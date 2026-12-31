import dgram from "node:dgram";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { probePlayers, probeServer } from "./probe";

/** A Source-style A2S_INFO answer, as Xash3D sends it. */
function infoPacket(
  name: string,
  map: string,
  players: number,
  slots: number,
  bots: number,
  folder = "cstrike",
  locked = false,
): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xff, 0xff, 0xff, 0x49, 48]),
    Buffer.from(`${name}\0${map}\0${folder}\0Counter-Strike\0`, "utf8"),
    Buffer.from([10, 0, players, slots, bots, 0x64, 0x6c, Number(locked), 1]),
  ]);
}

function playersPacket(list: { name: string; score: number; seconds: number }[]): Buffer {
  const parts = [Buffer.from([0xff, 0xff, 0xff, 0xff, 0x44, list.length])];
  list.forEach((p, i) => {
    const tail = Buffer.alloc(8);
    tail.writeInt32LE(p.score, 0);
    tail.writeFloatLE(p.seconds, 4);
    parts.push(Buffer.from([i]), Buffer.from(p.name + "\0", "utf8"), tail);
  });
  return Buffer.concat(parts);
}

const servers: dgram.Socket[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

/** A game server on loopback that asks for a challenge first, then answers. */
async function gameServer(answer: (request: Buffer) => Buffer | undefined, challenge = true): Promise<number> {
  const server = dgram.createSocket("udp4");
  servers.push(server);
  server.on("message", (request, from) => {
    const challenged = request.subarray(-4).equals(Buffer.from([1, 2, 3, 4]));
    if (challenge && !challenged) {
      server.send(Buffer.from([0xff, 0xff, 0xff, 0xff, 0x41, 1, 2, 3, 4]), from.port, from.address);
      return;
    }
    const reply = answer(request);
    if (reply) server.send(reply, from.port, from.address);
  });
  await new Promise<void>((resolve) => server.bind(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
}

/** What ioquake3 answers a getstatus with. */
const status = (name: string, map: string, ...players: string[]) =>
  Buffer.from(
    `\xff\xff\xff\xffstatusResponse\n\\sv_hostname\\${name}\\mapname\\${map}\\sv_maxclients\\12\n${players.join("\n")}\n`,
    "latin1",
  );
const isStatus = (request: Buffer) => request.toString("latin1", 4).startsWith("getstatus");

describe("asking a server about itself", () => {
  it("hears whether players need a password", async () => {
    const goldSrc = await gameServer(() => infoPacket("Clan night", "de_dust2", 1, 10, 0, "cstrike", true));
    expect((await probeServer("127.0.0.1", goldSrc, "cs16"))?.locked).toBe(true);
    const quake = (needpass: number) =>
      gameServer(
        (request) => (isStatus(request) ? status("Clan night", `q3dm17\\g_needpass\\${needpass}`) : undefined),
        false,
      );
    expect((await probeServer("127.0.0.1", await quake(1), "quake3"))?.locked).toBe(true);
    expect((await probeServer("127.0.0.1", await quake(0), "quake3"))?.locked).toBeUndefined();
  });

  it("reads its name, map, players and bots, and times the answer, through a challenge", async () => {
    const port = await gameServer(() => infoPacket("Dust2 only", "de_dust2", 14, 20, 2));
    const got = await probeServer("127.0.0.1", port, "cs16");
    expect(got).toMatchObject({ game: "cs16", name: "Dust2 only", map: "de_dust2", players: 14, slots: 20, bots: 2 });
    expect(got!.ping).toBeGreaterThanOrEqual(0);
    expect(got!.ping).toBeLessThan(1000);
  });

  it("reads who's on it", async () => {
    const port = await gameServer(() =>
      playersPacket([
        { name: "Vilkas", score: 24, seconds: 600 },
        { name: "Ruta", score: 19, seconds: 300.5 },
      ]),
    );
    expect(await probePlayers("127.0.0.1", port, "cs16")).toEqual([
      { name: "Vilkas", score: 24, seconds: 600 },
      { name: "Ruta", score: 19, seconds: 300 },
    ]);
  });

  it("gives up on a server that doesn't answer, or isn't Counter-Strike", async () => {
    const silent = await gameServer(() => undefined, false);
    expect(await probeServer("127.0.0.1", silent, "cs16", 150)).toBeUndefined();
    const other = await gameServer(() => Buffer.from("\xff\xff\xff\xffIxhalf-life\0", "latin1"), false);
    expect(await probeServer("127.0.0.1", other, "cs16", 150)).toBeUndefined();
  });

  it("reads a Half-Life server by the folder it runs, listed or not", async () => {
    const port = await gameServer(() => infoPacket("Black Mesa", "crossfire", 3, 16, 0, "valve"));
    const half = { game: "hldm", name: "Black Mesa", map: "crossfire", players: 3, slots: 16 };
    expect(await probeServer("127.0.0.1", port, "hldm")).toMatchObject(half);
    expect(await probeServer("127.0.0.1", port)).toMatchObject(half);
    expect(await probeServer("127.0.0.1", port, "cs16", 150)).toBeUndefined();
  });

  it("reads a Quake III Arena server, its bots and its players", async () => {
    const port = await gameServer(
      (request) =>
        isStatus(request) ? status("^1Railgun^7 Lounge", "q3dm17", '12 25 "Ace"', '9 0 "Sarge"') : undefined,
      false,
    );
    expect(await probeServer("127.0.0.1", port, "quake3")).toMatchObject({
      game: "quake3",
      name: "Railgun Lounge",
      map: "q3dm17",
      players: 2,
      slots: 12,
      bots: 1,
    });
    expect(await probePlayers("127.0.0.1", port, "quake3")).toEqual([
      { name: "Ace", score: 12, seconds: 0 },
      { name: "Sarge", score: 9, seconds: 0 },
    ]);
    expect(await probeServer("127.0.0.1", port, "cs16", 150)).toBeUndefined();
  });

  it("tells an Enemy Territory server from a Quake III Arena one, listed or not", async () => {
    const answers = (packet: Buffer) => gameServer((request) => (isStatus(request) ? packet : undefined), false);
    const et = await answers(status("^3Night^7 Convoy", "goldrush\\protocol\\84", '31 48 "Ruta"', '4 0 "Otto"'));
    const said = { game: "et", name: "Night Convoy", map: "goldrush", players: 2, bots: 1 };
    expect(await probeServer("127.0.0.1", et, "et")).toMatchObject(said);
    expect(await probeServer("127.0.0.1", et)).toMatchObject(said);
    expect(await probeServer("127.0.0.1", et, "quake3", 150)).toBeUndefined();
    expect((await probePlayers("127.0.0.1", et, "et"))?.map(({ name }) => name)).toEqual(["Ruta", "Otto"]);
    // A server that only calls itself so stays Quake III Arena's.
    const quake = await answers(status("protocol 84", "q3dm17\\com_protocol\\84"));
    expect((await probeServer("127.0.0.1", quake))?.game).toBe("quake3");
    expect(await probeServer("127.0.0.1", quake, "et", 150)).toBeUndefined();
  });

  it("tells an OpenArena server from a Quake III Arena one, listed or not", async () => {
    const answers = (packet: Buffer) => gameServer((request) => (isStatus(request) ? packet : undefined), false);
    const arena = await answers(status("^2Penguin^7 Parade", "oa_dm1\\gamename\\baseoa\\g_needpass\\0", '3 0 "Liz"'));
    const said = { game: "openarena", name: "Penguin Parade", map: "oa_dm1", players: 1, bots: 1 };
    expect(await probeServer("127.0.0.1", arena, "openarena")).toMatchObject(said);
    expect(await probeServer("127.0.0.1", arena)).toMatchObject(said);
    expect(await probeServer("127.0.0.1", arena, "quake3", 150)).toBeUndefined();
    expect((await probePlayers("127.0.0.1", arena, "openarena"))?.map(({ name }) => name)).toEqual(["Liz"]);
    // A server that only calls itself so stays Quake III Arena's.
    const quake = await answers(status("gamename baseoa", "q3dm17\\gamename\\baseq3"));
    expect((await probeServer("127.0.0.1", quake))?.game).toBe("quake3");
    expect(await probeServer("127.0.0.1", quake, "openarena", 150)).toBeUndefined();
  });

  it("finds out the game of a server nobody lists", async () => {
    const quake = await gameServer((request) => (isStatus(request) ? status("Arena", "q3dm7") : undefined), false);
    expect((await probeServer("127.0.0.1", quake))?.game).toBe("quake3");
    const cs = await gameServer((request) => (isStatus(request) ? undefined : infoPacket("Dust", "de_dust", 0, 20, 0)));
    expect((await probeServer("127.0.0.1", cs))?.game).toBe("cs16");
    const silent = await gameServer(() => undefined, false);
    expect(await probeServer("127.0.0.1", silent, undefined, 100)).toBeUndefined();
  });
});
