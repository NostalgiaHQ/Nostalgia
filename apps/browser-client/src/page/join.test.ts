import { expect, it, vi } from "vitest";

import { inviteLink } from "../place";
import { countPlayers, joinPlace, loadServer } from "./join";

const address = "85.12.34.56:27015";
const pins = ["a".repeat(64), "b".repeat(64)];
const search = "?server=" + address;
const server = { name: "Zombies", map: "zm_ice", players: 4, slots: 20, amxx: true, port: 27015 };
const registry = (fingerprints?: string[], target = address, game = "cs16") =>
  vi.fn(async () =>
    Response.json({
      servers: [
        {
          ...server,
          id: "one",
          game,
          address: target,
          bots: 1,
          country: "LT",
          version: "1",
          mode: game === "hldm" ? "hltdm" : "zombie",
          since: 1,
          checkedAt: 1,
          fingerprints,
          servicePort: 27023,
        },
      ],
      generatedAt: 1,
    }),
  );

it("resolves invites only through the site list and loads the live state from the selected host", async () => {
  const list = registry(pins);
  const link = inviteLink("https://nostalgia-games-server.download/play/", address);
  const place = await joinPlace(new URL(link).search + "&socket=wss://elsewhere.test", list);
  expect(list).toHaveBeenCalledWith("/api/servers?games=all", expect.anything());
  expect(place).toMatchObject({ address, fingerprints: pins, base: "https://85.12.34.56:27023/servers/27015/" });
  const get = vi.fn(async () => Response.json(server));
  expect(await loadServer(get, place!)).toMatchObject({
    kind: "ready",
    server: { id: address, region: "LT", amxx: true, mode: "zombie" },
  });
  expect(await loadServer(async () => Response.json({ ...server, mode: "war3" }), place!)).toMatchObject({
    server: { mode: "war3" },
  });
  // Older servers don't say.
  expect(await loadServer(get, place!)).toMatchObject({ locked: false });
  expect(await loadServer(async () => Response.json({ ...server, locked: true }), place!)).toMatchObject({
    locked: true,
  });
  expect(get).toHaveBeenCalledWith(
    place!.base + "server.json",
    expect.objectContaining({ credentials: "omit", redirect: "error" }),
  );
  expect(await countPlayers(get, place!, new AbortController().signal)).toEqual({
    players: 4,
    slots: 20,
    map: "zm_ice",
  });
  expect((await loadServer(async () => Response.json({ ...server, port: 27016 }), place!)).kind).toBe("offline");
  expect(
    await countPlayers(
      async () => {
        throw Error();
      },
      place!,
      new AbortController().signal,
    ),
  ).toBeNull();
});

it("refuses arbitrary destinations, unavailable servers and mismatched ports", async () => {
  expect(await joinPlace(search, registry())).toBeUndefined();
  expect(await joinPlace(search, registry(["short"]))).toBeUndefined();
  expect(await joinPlace(search, registry(pins, "1.2.3.4:27015"))).toBeUndefined();
  expect(await joinPlace("?server=evil.test:27015", registry(pins))).toBeUndefined();
});

it("permits loopback only on a local site for a local listing", async () => {
  const local = "127.0.0.1:27015";
  const list = registry(pins, local);
  expect(await joinPlace("?server=" + local, list)).toBeUndefined();
  expect((await joinPlace("?server=" + local, list, true))?.base).toBe("https://127.0.0.1:27023/servers/27015/");
});

it("finds a Half-Life server too, but none of a game with a page of its own", async () => {
  expect(await joinPlace(search, registry(pins, address, "hldm"))).toMatchObject({ mode: "hltdm" });
  expect(await joinPlace(search, registry(pins, address, "quake3"))).toBeUndefined();
});
