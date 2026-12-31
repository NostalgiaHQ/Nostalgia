// Asking a server of an id Tech 3 game about itself over UDP (getstatus): one answer has its name, map and players. It is
// read by Nostalgia Server's own parser (apps/server/src/games/idtech3/query.ts). The games answer in the same form.
import { parseStatus, STATUS_REQUEST } from "../../../server/src/games/idtech3/query.ts";
import type { ListedGame } from "@nostalgia/protocol";
import { exchange } from "./exchange";
import type { Probe, ProbedPlayer } from "./probe";

type Game = Extract<ListedGame, "quake3" | "et" | "openarena">;

const NOTHING = Buffer.alloc(0);
/** ET: Legacy has its network protocol, 84, among its settings. ioquake3 names its own `com_protocol`. */
const ET_PROTOCOL = /\\protocol\\84(?:\\|$)/;
/** OpenArena runs on ioquake3 as Quake III Arena does, under the name of its own folder of files. */
const OPENARENA_FILES = /\\gamename\\baseoa(?:\\|$)/;

function gameOf(settings: string): Game {
  if (ET_PROTOCOL.test(settings)) return "et";
  return OPENARENA_FILES.test(settings) ? "openarena" : "quake3";
}

/** What a server answered, with the game it runs. */
function read(packet: Buffer) {
  const status = parseStatus(packet);
  if (!status) return undefined;
  const [, settings = ""] = packet.toString("latin1").split("\n", 2);
  return { ...status, game: gameOf(settings) };
}

/** Asks for a server of `only`, or of any of these games. */
function asksFor(only?: Game) {
  const readOwn = (packet: Buffer) => {
    const status = read(packet);
    return only && status?.game !== only ? undefined : status;
  };
  return {
    /** The server's name, map and players, and its ping; undefined when it doesn't answer as such a server in time. */
    async probe(host: string, port: number, timeout?: number): Promise<Probe | undefined> {
      const answer = await exchange(host, port, STATUS_REQUEST, NOTHING, readOwn, timeout);
      if (!answer) return undefined;
      const { game, info } = answer.value;
      const { name, map, players, slots, bots = 0, locked } = info;
      return { game, ping: answer.ping, name, map, players, slots, bots, ...(locked && { locked }) };
    },
    /** Who's on the server, with their scores; the games don't say how long they've played. */
    async probePlayers(host: string, port: number, timeout?: number): Promise<ProbedPlayer[] | undefined> {
      const answer = await exchange(host, port, STATUS_REQUEST, NOTHING, readOwn, timeout);
      return answer?.value.players.map(({ name, score, seconds }) => ({ name, score, seconds }));
    },
  };
}

export const quake3 = asksFor("quake3");
export const et = asksFor("et");
export const openarena = asksFor("openarena");
/** Any of them, for a server nobody lists. */
export const idTech3 = asksFor();
