import { describe, expect, it } from "vitest";
import {
  ALL_GAMES_QUERY,
  checkPlayerName,
  ContentManifest,
  contentUrl,
  engineModules,
  GAME_MODES,
  GamePath,
  GameServerList,
  guestNick,
  ListedServer,
  HLDM_MODES,
  modOf,
  QUAKE3_MODES,
  readGameServers,
  ReportedMode,
  ServerList,
  StatusReply,
} from "./index";

describe("player names", () => {
  it.each(["dust_runner", "[NVX] Mira", "0xDEAD", "a.b-c", "Guest4821"])("accepts %s", (n) =>
    expect(checkPlayerName(n).ok).toBe(true),
  );
  it.each([
    ["ab", "short"],
    ["x".repeat(25), "long"],
    ["bad%name", "format char"],
    ['quote"name', "quote"],
    ["two  spaces", "double space"],
  ])("rejects %s (%s)", (n) => expect(checkPlayerName(n).ok).toBe(false));
  it("trims", () => expect(checkPlayerName("  dust  ")).toEqual({ ok: true, nick: "dust" }));
  it("guest names are Guest + 4 digits", () => {
    expect(guestNick(() => 0)).toBe("Guest1000");
    expect(guestNick(() => 0.99999)).toBe("Guest9999");
  });
});

describe("content manifest", () => {
  const hash = "a".repeat(64);
  const engine = Object.fromEntries(engineModules.map((n) => [n, { size: 1, sha256: hash }]));
  const manifest = (path: string) => ({
    version: 1,
    map: "de_dust2",
    engine,
    files: [{ path, size: 3, sha256: hash }],
  });

  it("accepts game paths under valve/ and cstrike/", () => {
    expect(ContentManifest.parse(manifest("cstrike/sound/nostalgia/headshot9.wav")).custom).toEqual([]);
    expect(GamePath.safeParse("valve/gfx.wad").success).toBe(true);
    expect(GamePath.safeParse("cstrike/maps/de_dust2.bsp").success).toBe(true);
  });

  it("rejects paths that leave the game folder or name another root", () => {
    for (const bad of [
      "cstrike/../etc/passwd",
      "cstrike/./x",
      "/cstrike/x",
      "cstrike//x",
      "dlls/cs.so",
      "cstrike/.hidden",
      "cstrike\\x",
      "cstrike/x\n",
    ]) {
      expect(GamePath.safeParse(bad).success, bad).toBe(false);
    }
    expect(ContentManifest.safeParse(manifest("cstrike/../../x")).success).toBe(false);
  });

  it("builds content URLs that carry the hash and escape names", () => {
    expect(contentUrl.file({ path: "cstrike/sound/a b.wav", size: 1, sha256: hash })).toBe(
      `files/cstrike/sound/a%20b.wav?h=${hash}`,
    );
    expect(contentUrl.engine("client", hash)).toBe(`engine/client.wasm?h=${hash}`);
  });
});

describe("game modes", () => {
  const reply = (mode?: unknown) => ({
    nonce: "abcdefghijklmnopqrstuvwx",
    name: "Nostalgia Classic",
    map: "de_dust2",
    players: 3,
    bots: 1,
    slots: 16,
    version: "0.3.1",
    ...(mode === undefined ? {} : { mode }),
  });

  it("keeps the ids released servers send", () => {
    expect(GAME_MODES).toEqual(["classic", "zombie", "war3", "csdm", "gungame"]);
    for (const mode of GAME_MODES) expect(StatusReply.parse(reply(mode)).mode).toBe(mode);
  });

  it("still takes a status with no mode, or one it doesn't know yet, as unknown", () => {
    expect(StatusReply.parse(reply()).mode).toBe("unknown");
    expect(StatusReply.parse(reply("surf")).mode).toBe("unknown");
    expect(StatusReply.parse(reply(7)).mode).toBe("unknown");
  });

  it("lists only known modes and unknown", () => {
    const listed = {
      ...reply(),
      id: "abcdefghjk",
      address: "203.0.113.7:27015",
      country: null,
      since: 0,
      checkedAt: 0,
    };
    expect(ListedServer.parse({ ...listed, mode: "unknown" }).mode).toBe("unknown");
    expect(ListedServer.safeParse({ ...listed, mode: "surf" }).success).toBe(false);
  });

  it("takes a status with no game as Counter-Strike's, and refuses a game it can't list", () => {
    expect(StatusReply.parse(reply("zombie")).game).toBe("cs16");
    expect(StatusReply.parse({ ...reply("q3duel"), game: "quake3", edition: "demo" })).toMatchObject({
      game: "quake3",
      mode: "q3duel",
      edition: "demo",
    });
    expect(StatusReply.parse({ ...reply("q3duel"), game: "quake3", edition: "gold" }).edition).toBeUndefined();
    expect(StatusReply.safeParse({ ...reply(), game: "doom" }).success).toBe(false);
    // A game the site doesn't list is refused as a game, though its mode is known.
    expect(StatusReply.parse(reply("etobj")).mode).toBe("etobj");
    expect(StatusReply.safeParse({ ...reply("etobj"), game: "et" }).success).toBe(false);
  });

  it("keeps Quake III Arena's modes off the list released clients check", () => {
    const listed = {
      ...reply(),
      id: "abcdefghjk",
      address: "203.0.113.7:27960",
      country: null,
      since: 0,
      checkedAt: 0,
    };
    expect(QUAKE3_MODES).toEqual(["q3ffa", "q3tdm", "q3duel", "q3ctf"]);
    for (const mode of QUAKE3_MODES) {
      const servers = [{ ...listed, game: "quake3", mode }];
      expect(ServerList.safeParse({ servers, generatedAt: 0 }).success).toBe(false);
      expect(GameServerList.parse({ servers, generatedAt: 0 }).servers[0]?.mode).toBe(mode);
    }
    const mixed = { servers: [{ ...listed, game: "cs16", mode: "q3ffa" }], generatedAt: 0 };
    expect(GameServerList.safeParse(mixed).success).toBe(false);
    expect(ALL_GAMES_QUERY).toBe("?games=all");
  });
});

describe("the list of every game", () => {
  const listed = {
    id: "abcdefghjk",
    address: "203.0.113.7:27015",
    country: null,
    name: "Black Mesa",
    map: "crossfire",
    players: 3,
    bots: 0,
    slots: 16,
    version: "2.2.0",
    since: 0,
    checkedAt: 0,
  };

  it("has Half-Life's servers with its own modes, off the list released clients check", () => {
    expect(HLDM_MODES).toEqual(["hlffa", "hltdm", "hlinstagib", "hllms", "hlctf"]);
    for (const mode of HLDM_MODES) {
      const servers = [{ ...listed, game: "hldm", mode }];
      expect(ServerList.safeParse({ servers, generatedAt: 0 }).success).toBe(false);
      expect(GameServerList.parse({ servers, generatedAt: 0 }).servers[0]?.mode).toBe(mode);
      expect(ReportedMode.parse(mode)).toBe(mode);
    }
    expect(["hlffa", "hltdm", "classic", "unknown", undefined].map(modOf)).toEqual([
      "valve",
      "valve",
      "cstrike",
      "cstrike",
      "cstrike",
    ]);
  });

  it("is read without the servers of a game this release doesn't know", () => {
    const servers = [
      { ...listed, game: "cs16", mode: "classic" },
      { ...listed, game: "doom", mode: "coop" },
    ];
    expect(readGameServers({ servers, generatedAt: 7 })).toEqual({
      servers: [expect.objectContaining({ game: "cs16" })],
      generatedAt: 7,
    });
    expect(() => readGameServers({ error: "no" })).toThrow();
  });
});
