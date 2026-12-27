// Asking a Counter-Strike server about itself over UDP, as a game's server browser does (A2S_INFO and A2S_PLAYER, which
// Xash3D answers): its name, map and players. The packets are read by Nostalgia Server's own parsers
// (apps/server/src/games/goldsrc/query.ts).
import { parseInfo, parsePlayers } from "../../../server/src/games/goldsrc/query.ts";
import { exchange } from "./exchange";
import type { Probe, ProbedPlayer } from "./probe";

const INFO = Buffer.from("\xff\xff\xff\xffTSource Engine Query\0", "latin1");
const PLAYERS = Buffer.from("ffffffff55", "hex");

/** The server's name, map and players, and its ping; undefined when it doesn't answer as a CS 1.6 server in time. */
export async function probe(host: string, port: number, timeout?: number): Promise<Probe | undefined> {
  const answer = await exchange(host, port, INFO, Buffer.alloc(0), (packet) => parseInfo(packet, "cstrike"), timeout);
  if (!answer) return undefined;
  const { name, map, players, slots, bots = 0 } = answer.value;
  return { game: "cs16", ping: answer.ping, name, map, players, slots, bots };
}

/** Who's on the server, with their scores and time in it; undefined when it doesn't answer in time. */
export async function probePlayers(host: string, port: number, timeout?: number): Promise<ProbedPlayer[] | undefined> {
  const answer = await exchange(host, port, PLAYERS, Buffer.alloc(4, 255), parsePlayers, timeout);
  return answer?.value.map(({ name, score, seconds }) => ({ name, score, seconds }));
}
