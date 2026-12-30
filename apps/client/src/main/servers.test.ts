import { describe, expect, it, vi } from "vitest";
import { createServerList, LIST_FRESH_MS, REFRESH_MIN_MS } from "./servers";

const listed = {
  id: "abcdefghjk",
  address: "203.0.113.24:27015",
  country: "LT",
  name: "Dust2 only",
  map: "de_dust2",
  players: 14,
  bots: 2,
  slots: 20,
  game: "cs16",
  mode: "classic",
  version: "0.1.0",
  since: 1,
  checkedAt: 2,
};

function setup(responses: (() => Response | Promise<Response>)[]) {
  let clock = 1_000_000;
  const fetch = vi.fn(async () => (responses.shift() ?? (() => new Response("", { status: 500 })))());
  const list = createServerList({ fetch, now: () => clock });
  return { list, fetch, tick: (ms: number) => (clock += ms) };
}

const ok = () => new Response(JSON.stringify({ servers: [listed], generatedAt: 5 }));

describe("Nostalgia's server list", () => {
  it("is fetched once for everyone asking within 30 seconds", async () => {
    const { list, fetch, tick } = setup([ok, ok]);
    const [a, b] = await Promise.all([list.get(), list.get()]);
    expect(a).toEqual({ servers: [listed], generatedAt: 5 });
    expect(b).toBe(a);
    tick(LIST_FRESH_MS - 1);
    await list.get();
    expect(fetch).toHaveBeenCalledOnce();
    tick(1);
    await list.get();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("lets Refresh fetch again only 10 seconds after the last fetch", async () => {
    const { list, fetch, tick } = setup([ok, ok]);
    expect(list.refreshAt()).toBe(0);
    await list.get();
    expect(list.refreshAt()).toBe(1_000_000 + REFRESH_MIN_MS);
    tick(REFRESH_MIN_MS - 1);
    await list.get(true);
    expect(fetch).toHaveBeenCalledOnce();
    tick(1);
    await list.get(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps the last list, with why, when a fetch fails", async () => {
    const { list, tick } = setup([
      ok,
      () => new Response("busy", { status: 503 }),
      () => Promise.reject(Error("offline")),
    ]);
    await list.get();
    tick(LIST_FRESH_MS);
    expect(await list.get()).toEqual({ servers: [listed], generatedAt: 5, error: "The server list answered 503." });
    tick(LIST_FRESH_MS);
    expect((await list.get()).error).toBe("Couldn't reach the server list.");
    expect(list.find("203.0.113.24:27015")?.name).toBe("Dust2 only");
  });

  it("has every game's servers, and leaves out one this release doesn't know", async () => {
    const quake = { ...listed, address: "203.0.113.24:27960", game: "quake3", mode: "q3duel", edition: "demo" };
    const later = [
      { ...listed, game: "doom" },
      { ...listed, mode: "surf" },
    ];
    const { list, fetch } = setup([() => Response.json({ servers: [listed, ...later, quake], generatedAt: 5 })]);
    expect((await list.get()).servers).toEqual([listed, quake]);
    expect(fetch).toHaveBeenCalledWith(
      "https://nostalgia-games-server.download/api/servers?games=all",
      expect.anything(),
    );
  });

  it("refuses a list that isn't one", async () => {
    const { list } = setup([() => new Response(JSON.stringify({ servers: [{ address: 1 }] }))]);
    expect(await list.get()).toEqual({ servers: [], generatedAt: 0, error: "Couldn't reach the server list." });
  });
});
