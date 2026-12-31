// Asking a Quake III Arena server about itself over UDP (getstatus): one answer has its name, map and players. It is read
// by Nostalgia Server's own parser (apps/server/src/games/idtech3/query.ts).
import { parseStatus, STATUS_REQUEST } from "../../../server/src/games/idtech3/query.ts";
import { exchange } from "./exchange";
import type { Probe, ProbedPlayer } from "./probe";

const NOTHING = Buffer.alloc(0);

/** The server's name, map and players, and its ping; undefined when it doesn't answer as Quake III Arena in time. */
export async function probe(host: string, port: number, timeout?: number): Promise<Probe | undefined> {
  const answer = await exchange(host, port, STATUS_REQUEST, NOTHING, parseStatus, timeout);
  if (!answer) return undefined;
  const { name, map, players, slots, bots = 0, locked } = answer.value.info;
  return { game: "quake3", ping: answer.ping, name, map, players, slots, bots, ...(locked && { locked }) };
}

/** Who's on the server, with their scores; the game doesn't say how long they've played. */
export async function probePlayers(host: string, port: number, timeout?: number): Promise<ProbedPlayer[] | undefined> {
  const answer = await exchange(host, port, STATUS_REQUEST, NOTHING, parseStatus, timeout);
  return answer?.value.players.map(({ name, score, seconds }) => ({ name, score, seconds }));
}
