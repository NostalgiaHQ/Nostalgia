import { describe, expect, it, vi } from "vitest";
import { loadServer, placeIn } from "@/lib/openarena/server";
import { fakeHost } from "./fakeHost";
import { openDirect, type PageGame } from "./page";
import { openSitePage } from "./sitePage";

const place = { address: "85.12.34.56:27960", base: "https://85.12.34.56:27023/servers/27960/", port: 27960 };
const live = { game: "openarena", mode: "oatdm", name: "Arena", map: "oa_dm1", players: 3, slots: 8, port: 27960 };
const game: PageGame<Extract<Awaited<ReturnType<typeof loadServer>>, { kind: "ready" }>["server"]> = {
  id: "openarena",
  modes: [
    { id: "oatdm", name: "Team Deathmatch", picture: "oatdm" },
    { id: "oaffa", name: "Free for All", picture: null },
  ],
  unknownMode: "OpenArena",
  load: loadServer,
};
const open = async (server: object = live) => {
  const host = fakeHost(place.base, server);
  const page = await openDirect(game, place, { host, caches: undefined });
  if (page.kind === "offline") throw Error(page.message);
  return { host, page };
};

describe("a page that connects by itself", () => {
  it("shows the server as its host says it is, in its mode's name and picture", async () => {
    const { page } = await open();
    expect(page.screen.server).toMatchObject({ name: "Arena", modeName: "Team Deathmatch" });
    expect(page.screen.picture).toBe("art/oatdm.webp");
    expect((await open({ ...live, mode: "oaffa" })).page.screen.picture).toBeNull();
    expect((await open({ ...live, mode: "new" })).page.screen).toMatchObject({
      server: { modeName: "OpenArena" },
      picture: null,
    });
  });

  it("says why there is no server to join", async () => {
    const offline = (host: ReturnType<typeof fakeHost>) => openDirect(game, place, { host, caches: undefined });
    expect(await offline(fakeHost(place.base, undefined))).toMatchObject({ kind: "offline" });
    expect(await offline(fakeHost(place.base, { ...live, port: 1 }))).toMatchObject({ kind: "offline" });
  });

  it("asks again for the map and the players, and has nothing to say when the host is silent", async () => {
    const { host, page } = await open();
    host.server = { ...live, map: "oa_dm3", players: 5 };
    expect(await page.screen.look()).toEqual({ map: "oa_dm3", players: 5 });
    expect(placeIn(await page.ask())?.map).toBe("oa_dm3");
    host.server = undefined;
    expect(await page.screen.look()).toBeNull();
  });

  it("opens the game's connection only when the player plays, and gets the files over it", async () => {
    const { host, page } = await open();
    expect(host.open).not.toHaveBeenCalled();
    const session = page.session();
    expect(session.transport).toBe(host.transport);
    const { signal } = new AbortController();
    const install = vi.fn();
    await session.loadPacks(await session.listPacks(signal), install, { signal, progress: () => {} });
    expect(install).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: "pak0.pk3" }), host.pack);
    expect(host.asked.every((url) => url.startsWith(place.base))).toBe(true);
  });
});

describe("the site's page", () => {
  const visit = (server: object, kept: Partial<Storage> = {}) => {
    const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, ...kept } as unknown as Storage;
    const host = fakeHost(place.base, server);
    const page = "https://nostalgia-games-server.download/play/openarena/";
    return openSitePage(game, place, { host, storage, tab: storage, caches: undefined, page });
  };

  it("knows its player again by the browser's secret for the server", async () => {
    const kept = "k".repeat(22);
    const getItem = (name: string) => (name === `nostalgia.adminKey.${place.address}` ? kept : null);
    const page = await visit(live, { getItem });
    expect(page.kind === "ready" && page.session().adminKey).toBe(kept);
  });

  it("asks for a password only where the server has one, and invites to the server", async () => {
    expect(await visit(live)).toMatchObject({
      screen: {
        password: undefined,
        invite: `https://nostalgia-games-server.download/play/openarena/?server=${place.address}`,
        exit: { href: "/servers/" },
      },
    });
    expect(await visit({ ...live, locked: true })).toMatchObject({ screen: { password: { ask: expect.anything() } } });
  });
});
