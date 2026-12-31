import { describe, expect, it } from "vitest";
import { GameServerList, RegisterResponse, ServerList, type StatusReply } from "@nostalgia/protocol";
import { countryOf, type Deps, handle, isPrivate, listAddress } from "./api";
import { findByAddress, MAX_PER_IP } from "./store";
import { memoryDb } from "./testing/db";
import { type Answer, fakeDial, httpJson, nonceOf } from "./testing/socket";

const T = 1_800_000_000_000;
const status = (nonce: string): StatusReply => ({
  nonce,
  name: "Nostalgia Classic",
  map: "de_dust2",
  players: 3,
  bots: 2,
  slots: 16,
  game: "cs16",
  mode: "zombie",
  version: "0.1.0",
});
const nostalgia: Answer = (request) => httpJson(status(nonceOf(request)));

let counter = 0;
function setup(answer: Answer | "refuse" | "hang" = nostalgia, extra: Partial<Deps> = {}) {
  const db = memoryDb();
  const dial = fakeDial(answer);
  const deps: Deps = {
    db,
    dial,
    now: () => T,
    // Distinct bytes each call, so ids and tokens differ.
    random: (size) => Uint8Array.from({ length: size }, (_, i) => (i * 7 + counter++) % 256),
    ...extra,
  };
  return { db, dial, deps };
}

const post = (body: unknown, ip = "203.0.113.7", country?: string): Request => {
  const request = new Request("https://nostalgia-games-server.download/api/servers", {
    method: "POST",
    headers: { "cf-connecting-ip": ip, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (country) Object.defineProperty(request, "cf", { value: { country } });
  return request;
};

it("returns only the current visitor's country without caching it", async () => {
  const { deps } = setup();
  for (const country of ["LT", "XX", "T1", null]) {
    const request = new Request("https://nostalgia-games-server.download/api/country");
    Object.defineProperty(request, "cf", { value: { country } });
    const response = await handle(request, deps);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(await response.json()).toEqual({ country: country === "LT" ? "LT" : null });
  }
});

describe("POST /api/servers", () => {
  it("checks the address the request came from, never one in the body, and lists it", async () => {
    const { deps, dial, db } = setup();
    const response = await handle(post({ port: 27015, ip: "198.51.100.1" }, "203.0.113.7", "LT"), deps);
    expect(response.status).toBe(201);
    const body = RegisterResponse.parse(await response.json());
    expect(body.interval).toBe(1800);
    expect(body.address).toBe("203.0.113.7");
    expect(dial.calls).toEqual(["203.0.113.7:27015"]);
    expect(await findByAddress(db, "203.0.113.7", 27015)).toMatchObject({ id: body.id, country: "LT", mode: "zombie" });
  });

  it("lists a server that sends no mode, or one it doesn't know yet, as unknown", async () => {
    const { mode: _, ...modeless } = status("x");
    for (const [port, mode] of [
      [27015, undefined],
      [27016, "surf"],
    ] as const) {
      const { deps } = setup((request) => httpJson({ ...modeless, nonce: nonceOf(request), mode }));
      expect((await handle(post({ port }), deps)).status).toBe(201);
      const list = ServerList.parse(
        await (await handle(new Request("https://nostalgia-games-server.download/api/servers"), deps)).json(),
      );
      expect(list.servers.map((server) => server.mode)).toEqual(["unknown"]);
    }
  });

  it("refuses a server it can't reach, with a message the host can act on", async () => {
    const { deps, db } = setup("refuse");
    const response = await handle(post({ port: 27015 }), deps);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "unreachable",
      message: "Not reachable from the internet at 203.0.113.7:27015. Forward port 27015, TCP and UDP, to this server.",
    });
    expect(await findByAddress(db, "203.0.113.7", 27015)).toBeNull();
  });

  it("refuses a port that answers but isn't a Nostalgia Server", async () => {
    const { deps } = setup(() => "HTTP/1.1 200 OK\r\n\r\n<html>router</html>");
    const response = await handle(post({ port: 27015 }), deps);
    expect(response.status).toBe(422);
    expect(((await response.json()) as { error: string }).error).toBe("reply");
  });

  it("refuses IPv6, private addresses and bad ports without checking anything", async () => {
    const { deps, dial } = setup();
    expect((await handle(post({ port: 27015 }, "2001:db8::1"), deps)).status).toBe(400);
    expect((await handle(post({ port: 27015 }, "192.168.1.20"), deps)).status).toBe(400);
    expect((await handle(post({ port: 80 }), deps)).status).toBe(400);
    expect((await handle(post("nope"), deps)).status).toBe(400);
    expect(dial.calls).toEqual([]);
  });

  it("takes loopback registrations only in local development", async () => {
    const { deps } = setup(nostalgia, { allowPrivate: true });
    expect((await handle(post({ port: 27015 }, "127.0.0.1"), deps)).status).toBe(201);
  });

  it("lets one address list a limited number of servers, but re-register those it has", async () => {
    const { deps } = setup();
    for (let i = 0; i < MAX_PER_IP; i++) expect((await handle(post({ port: 27015 + i }), deps)).status).toBe(201);
    const over = await handle(post({ port: 28000 }), deps);
    expect(over.status).toBe(429);
    expect((await handle(post({ port: 27015 }), deps)).status).toBe(201);
  });
});

describe("DELETE /api/servers/{id}", () => {
  it("unregisters with the token from the latest registration only", async () => {
    const { deps, db } = setup();
    const first = RegisterResponse.parse(await (await handle(post({ port: 27015 }), deps)).json());
    const second = RegisterResponse.parse(await (await handle(post({ port: 27015 }), deps)).json());
    expect(second.id).toBe(first.id);
    const del = (token: string) =>
      handle(
        new Request(`https://nostalgia-games-server.download/api/servers/${first.id}`, {
          method: "DELETE",
          headers: { authorization: `Bearer ${token}` },
        }),
        deps,
      );
    expect((await del(first.token)).status).toBe(404);
    expect((await del(second.token)).status).toBe(204);
    expect(await findByAddress(db, "203.0.113.7", 27015)).toBeNull();
  });
});

describe("GET /api/servers", () => {
  it("serves the visible servers, cacheable for half a minute", async () => {
    const { deps } = setup();
    await handle(post({ port: 27015 }, "203.0.113.7", "DE"), deps);
    const response = await handle(new Request("https://nostalgia-games-server.download/api/servers"), deps);
    expect(response.headers.get("cache-control")).toBe("public, max-age=30");
    const list = ServerList.parse(await response.json());
    expect(list.generatedAt).toBe(T);
    expect(list.servers).toEqual([
      expect.objectContaining({ address: "203.0.113.7:27015", country: "DE", name: "Nostalgia Classic", players: 3 }),
    ]);
    // Nothing secret leaves the registry.
    expect(JSON.stringify(list)).not.toMatch(/token|hash/);
  });

  it("keeps Quake III Arena's servers for those who ask for every game", async () => {
    const { deps } = setup((request) => {
      const quake = { game: "quake3", mode: "q3duel", edition: "demo", map: "q3tourney2", name: "Duels" } as const;
      const port = /:(\d+)\r\n/.exec(request)?.[1];
      return httpJson({ ...status(nonceOf(request)), ...(port === "27960" ? quake : {}) });
    });
    for (const port of [27015, 27960]) expect((await handle(post({ port }), deps)).status).toBe(201);
    const get = async (query: string) =>
      (await handle(new Request(`https://nostalgia-games-server.download/api/servers${query}`), deps)).json();
    // What a released desktop client asks, and checks.
    expect(ServerList.parse(await get("")).servers.map((server) => server.name)).toEqual(["Nostalgia Classic"]);
    const all = GameServerList.parse(await get("?games=all")).servers;
    expect(all.map((server) => [server.name, server.game, server.mode])).toEqual([
      ["Duels", "quake3", "q3duel"],
      ["Nostalgia Classic", "cs16", "zombie"],
    ]);
  });

  it.each([
    { game: "hldm", mode: "hltdm", map: "crossfire", name: "Black Mesa" },
    { game: "dod", mode: "dodrealism", map: "dod_anzio", name: "Rain over Anzio" },
    { game: "et", mode: "etobj", map: "oasis", name: "Night Convoy" },
    { game: "openarena", mode: "oaelim", map: "oa_dm1", name: "Penguin Parade" },
  ] as const)("lists $game's servers there too, with a mode of their own", async (own) => {
    const { deps } = setup((request) => httpJson({ ...status(nonceOf(request)), ...own }));
    expect((await handle(post({ port: 27015 }), deps)).status).toBe(201);
    const get = async (query: string) =>
      (await handle(new Request(`https://nostalgia-games-server.download/api/servers${query}`), deps)).json();
    expect(ServerList.parse(await get("")).servers).toEqual([]);
    expect(GameServerList.parse(await get("?games=all")).servers).toEqual([expect.objectContaining(own)]);
  });

  it("caches the two lists apart, and no others", () => {
    const address = (query: string) =>
      listAddress(new URL(`https://nostalgia-games-server.download/api/servers${query}`));
    expect(address("")).toBe("https://nostalgia-games-server.download/api/servers");
    expect(address("?games=all")).toBe("https://nostalgia-games-server.download/api/servers?games=all");
    expect(address("?bust=1")).toBe("https://nostalgia-games-server.download/api/servers");
  });

  it("answers other paths and methods plainly", async () => {
    const { deps } = setup();
    expect((await handle(new Request("https://nostalgia-games-server.download/api/nope"), deps)).status).toBe(404);
    expect(
      (await handle(new Request("https://nostalgia-games-server.download/api/servers", { method: "PUT" }), deps))
        .status,
    ).toBe(405);
  });
});

describe("addresses", () => {
  it.each([
    "10.0.0.1",
    "127.0.0.1",
    "100.64.0.1",
    "169.254.1.1",
    "172.16.0.1",
    "192.168.0.1",
    "224.0.0.1",
    "0.1.2.3",
    "300.1.1.1",
    "nope",
  ])("%s is private or invalid", (ip) => expect(isPrivate(ip)).toBe(true));
  it.each(["203.0.113.7", "8.8.8.8", "172.32.0.1", "100.128.0.1"])("%s is public", (ip) =>
    expect(isPrivate(ip)).toBe(false),
  );

  it("keeps Cloudflare's country but not its unknown and Tor codes", () => {
    const withCf = (country: string) => Object.assign(new Request("https://x"), { cf: { country } });
    expect(countryOf(withCf("LT"))).toBe("LT");
    expect(countryOf(withCf("XX"))).toBeNull();
    expect(countryOf(withCf("T1"))).toBeNull();
    expect(countryOf(new Request("https://x"))).toBeNull();
  });
});

it("checks both pins on the host's shared port before publishing them", async () => {
  const fingerprints = ["a".repeat(64), "b".repeat(64)];
  const body = { port: 27016, servicePort: 27023, fingerprints };
  const { deps, dial } = setup((request) => {
    expect(request).toContain("GET /servers/27016/nostalgia/status?nonce=");
    return httpJson({ ...status(nonceOf(request)), servicePort: 27023, fingerprints });
  });
  expect((await handle(post({ ...body, servicePort: 27016 }), deps)).status).toBe(400);
  expect((await handle(post({ ...body, fingerprints: ["bad"] }), deps)).status).toBe(400);
  expect((await handle(post({ ...body, fingerprints: fingerprints.toReversed() }), deps)).status).toBe(422);
  expect((await handle(post(body), deps)).status).toBe(201);
  expect(JSON.stringify(dial.calls)).toContain("27023");
});
