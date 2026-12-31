import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ListedGameServer } from "@nostalgia/protocol";
import { bsp } from "../../../../packages/content/src/fixtures";
import type { Probe } from "./probe";
import type { GameFilesStatus } from "./game-files";
import { createClientHost, type ClientHostOptions, LOCAL_CONTENT, PROBES_AT_ONCE } from "./host";
import { clientPaths } from "./paths";
import type { syncServerFiles } from "./server-files";

let root: string;
const at = (...parts: string[]) => join(root, ...parts);
function put(path: string, text: string): void {
  mkdirSync(dirname(at(path)), { recursive: true });
  writeFileSync(at(path), text);
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "nostalgia-client-host-"));
  put("build/base-files.txt", "cstrike/liblist.gam\n");
  put("game/cstrike/liblist.gam", 'game "Counter-Strike"');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const answer: Probe = { game: "cs16", ping: 31, name: "Dust2 only", map: "de_dust2", players: 3, slots: 20, bots: 0 };
const ready: GameFilesStatus = { games: { cs16: null, dod: null }, mapPack: true, installing: null, note: null };
const here = (folder: string) => ({ folder, from: "steam" }) as const;

function setup(overrides: Partial<ClientHostOptions> = {}) {
  const synced: Parameters<typeof syncServerFiles>[0][] = [];
  const host = createClientHost({
    paths: clientPaths(at("userData")),
    build: {
      engine: at("build/engine"),
      client: at("build/client"),
      halflife: at("build/halflife"),
      dod: at("build/dod"),
      skies: at("build/skies"),
      lists: at("build"),
    },
    gameFiles: { status: () => ({ ...ready, games: { cs16: here(at("game")), dod: null } }) },
    list: {
      get: async (refresh) => ({ servers: [], generatedAt: refresh ? 2 : 1 }),
      refreshAt: () => 12_345,
      find: () => undefined,
    },
    fetch: async () => new Response(""),
    lookup: async (name) => (name === "play.example.com" ? "198.51.100.7" : Promise.reject(Error("ENOTFOUND"))),
    probe: async () => answer,
    players: async () => [{ name: "ace", score: 4, seconds: 60 }],
    sync: async (options) => {
      synced.push(options);
      mkdirSync(join(options.folder, "sound"), { recursive: true });
      writeFileSync(join(options.folder, "sound", "own.wav"), "own");
      options.onProgress?.({ done: 3, total: 3, files: 1, of: 1 });
      return { kind: "synced", fetched: 1, bytes: 3, pack: null };
    },
    ...overrides,
  });
  return { host, synced };
}

describe("the client host", () => {
  it("gives Nostalgia's server list with when Refresh may fetch again", async () => {
    const { host } = setup();
    expect(await host.list(false)).toEqual({ servers: [], generatedAt: 1, refreshAt: 12_345 });
    expect((await host.list(true)).generatedAt).toBe(2);
  });

  it("probes only server addresses, a few at a time", async () => {
    let active = 0;
    let most = 0;
    const { host } = setup({
      probe: async (hostName, port) => {
        most = Math.max(most, ++active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        return port === 27016 ? undefined : { ...answer, name: hostName };
      },
    });
    await expect(host.probe("203.0.113.5:27015;quit")).rejects.toThrow("That isn't a server address.");
    await expect(host.probe(42)).rejects.toThrow("That isn't a server address.");
    expect(await host.probe("203.0.113.5:27016")).toBeNull();
    const all = await Promise.all(Array.from({ length: 40 }, (_, i) => host.probe(`203.0.113.${i + 1}:27015`)));
    expect(all.map((p) => p?.name)).toEqual(Array.from({ length: 40 }, (_, i) => `203.0.113.${i + 1}`));
    expect(most).toBe(PROBES_AT_ONCE);
    expect(await host.players("203.0.113.5")).toEqual([{ name: "ace", score: 4, seconds: 60 }]);
  });

  it("gets a join ready: the address resolved, the server's files fetched, its content served", async () => {
    const { host, synced } = setup();
    const progress: unknown[] = [];
    const prepared = await host.prepare("play.example.com:27016", (p) => progress.push(p));
    expect(prepared).toEqual({
      game: "cs16",
      server: { host: "198.51.100.7", port: 27016 },
      address: "198.51.100.7:27016",
      contentBase: "content/198.51.100.7_27016/",
      probe: answer,
      files: { kind: "synced" },
    });
    expect(synced[0]?.servicePort).toBe("discover");
    expect(synced.map((s) => [s.address, s.folder])).toEqual([
      [{ host: "198.51.100.7", port: 27016 }, at("userData", "servers", "198.51.100.7_27016")],
    ]);
    expect(progress).toEqual([{ done: 3, total: 3, files: 1, of: 1 }]);

    const own = host.content("198.51.100.7_27016")?.reply("custom/cstrike/sound/own.wav", new URLSearchParams());
    expect(own?.kind === "file" && readFileSync(own.file, "utf8")).toBe("own");
    expect(host.content("203.0.113.5_27015")).toBeUndefined();
  });

  it("gets a Half-Life server ready with Half-Life's content, and none of Counter-Strike's", async () => {
    put("build/base-files-valve.txt", "valve/liblist.gam\ncstrike/liblist.gam\n");
    put("game/valve/liblist.gam", 'game "Half-Life"');
    for (const file of [
      "engine/xash.wasm",
      "engine/filesystem_stdio.wasm",
      "engine/libref_webgl2.wasm",
      "engine/libmenu.wasm",
      "engine/valve/extras.pk3",
      "halflife/cl_dll/client_emscripten_wasm32.wasm",
      "halflife/dlls/hl_emscripten_wasm32.so",
    ])
      put(`build/${file}`, file);
    mkdirSync(at("game/valve/maps"));
    writeFileSync(at("game/valve/maps/crossfire.bsp"), bsp("{}", []));
    const { host, synced } = setup({ probe: async () => ({ ...answer, game: "hldm", map: "crossfire" }) });
    const prepared = await host.prepare("203.0.113.9:27015");
    expect(prepared).toMatchObject({ game: "hldm", files: { kind: "synced" } });
    expect(synced).toHaveLength(1);
    const reply = host.content("203.0.113.9_27015")!.reply("manifest.json", new URLSearchParams({ map: "crossfire" }));
    const { files, custom } = (reply as { body: { files: { path: string }[]; custom: { path: string }[] } }).body;
    expect(files.map((f) => f.path).toSorted()).toEqual([
      "valve/extras.pk3",
      "valve/liblist.gam",
      "valve/maps/crossfire.bsp",
    ]);
    expect(custom.map((f) => f.path)).toEqual(["valve/sound/own.wav"]);
  });

  it("gets a Day of Defeat server ready from its own set of files, with no need of the map pack", async () => {
    put("build/base-files-dod.txt", "valve/liblist.gam\ndod/liblist.gam\n");
    put("game-dod/valve/liblist.gam", 'game "Half-Life"');
    put("game-dod/dod/liblist.gam", 'game "Day of Defeat"');
    for (const file of [
      "engine/xash.wasm",
      "engine/filesystem_stdio.wasm",
      "engine/libref_webgl2.wasm",
      "engine/libmenu.wasm",
      "engine/valve/extras.pk3",
    ])
      put(`build/${file}`, file);
    mkdirSync(at("game-dod/dod/maps"));
    writeFileSync(at("game-dod/dod/maps/dod_anzio.bsp"), bsp("{}", []));
    const probe = async () => ({ ...answer, game: "dod" as const, map: "dod_anzio" });
    const games = { cs16: null, dod: here(at("game-dod")) };
    const { host } = setup({ probe, gameFiles: { status: () => ({ ...ready, mapPack: false, games }) } });
    expect(await host.prepare("203.0.113.9:27015")).toMatchObject({ game: "dod", files: { kind: "synced" } });
    const own = host.content("203.0.113.9_27015")!.reply("custom/dod/sound/own.wav", new URLSearchParams());
    expect(own?.kind === "file" && readFileSync(own.file, "utf8")).toBe("own");
    // Counter-Strike's files are no use to it, nor its to Counter-Strike.
    await expect(setup({ probe }).host.prepare("203.0.113.9:27015")).rejects.toThrow("aren't installed yet");
  });

  it("serves the game data without a server, for the launcher, once there is game data", () => {
    put("game/valve/logos/lambda.bmp", "BM");
    const local = setup().host.content(LOCAL_CONTENT)?.reply("files/valve/logos/lambda.bmp", new URLSearchParams());
    expect(local?.kind === "file" && readFileSync(local.file, "utf8")).toBe("BM");
    expect(setup({ gameFiles: { status: () => ready } }).host.content(LOCAL_CONTENT)).toBeUndefined();
  });

  it("joins without the server's files when they can't be fetched, and says why", async () => {
    const { host } = setup({
      sync: async () => Promise.reject(Error("The server's file sound/a.wav didn't arrive whole.")),
    });
    const prepared = await host.prepare("203.0.113.5:27015");
    expect(prepared).toMatchObject({
      files: { kind: "failed", message: "The server's file sound/a.wav didn't arrive whole." },
    });
    expect(host.content("203.0.113.5_27015")).toBeDefined();
  });

  it("gets nothing ready before the game files are here, or for a server it can't find", async () => {
    await expect(setup({ gameFiles: { status: () => ready } }).host.prepare("203.0.113.5:27015")).rejects.toThrow(
      "The game files aren't installed yet.",
    );
    await expect(setup().host.prepare("gone.example.com")).rejects.toThrow(
      "Couldn't find the server gone.example.com.",
    );
  });
});

describe.each([
  ["quake3", "q3dm17", "Quake III"],
  ["et", "goldrush", "Wolfenstein: Enemy Territory"],
  ["openarena", "oa_dm1", "OpenArena"],
] as const)("a server of %s, whose page connects by itself", (game, map, name) => {
  const pins = ["a".repeat(64)];
  const listed = {
    game,
    address: "203.0.113.9:27960",
    servicePort: 27023,
    fingerprints: pins,
  } as ListedGameServer;
  const said: Probe = { ...answer, game, map };
  const listing = (...servers: ListedGameServer[]): Partial<ClientHostOptions> => ({
    // No game files here: the server sends what its maps need.
    gameFiles: { status: () => ready },
    list: {
      get: async () => ({ servers, generatedAt: 1 }),
      refreshAt: () => 0,
      find: (address) => servers.find((server) => server.address === address),
    },
    probe: async (_host, _port, asked) => (asked === "cs16" ? undefined : said),
  });

  it("is ready with its host's direct connection, the only place its page may reach", async () => {
    const { host, synced } = setup(listing(listed));
    expect(host.reachable()).toEqual([]);
    expect(await host.prepare("203.0.113.9:27960")).toEqual({
      game,
      server: { host: "203.0.113.9", port: 27960 },
      address: "203.0.113.9:27960",
      base: "https://203.0.113.9:27023/servers/27960/",
      fingerprints: pins,
      probe: said,
    });
    expect(host.reachable()).toEqual(["https://203.0.113.9:27023"]);
    expect(synced).toEqual([]);
  });

  it("is asked in its own game's words", async () => {
    const asked: unknown[] = [];
    const { host } = setup({
      ...listing(listed),
      probe: async (_host, port, as) => void asked.push([port, as]) as undefined,
    });
    await host.probe("203.0.113.9:27960");
    await host.probe("203.0.113.9:27961");
    expect(asked).toEqual([
      [27960, game],
      [27961, undefined],
    ]);
  });

  it("can't be joined when nobody lists it, or when it takes no connections from pages", async () => {
    await expect(setup(listing()).host.prepare("203.0.113.9:27960")).rejects.toThrow(`doesn't have this ${name}`);
    const closed = { ...listed, fingerprints: undefined };
    await expect(setup(listing(closed)).host.prepare("203.0.113.9:27960")).rejects.toThrow("takes no players");
  });
});
