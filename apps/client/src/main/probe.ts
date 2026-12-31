// What a game server says about itself over UDP, and how long the answer took, which the list shows as its ping. The
// browser can't send UDP, which is why the site's list shows no ping; the client can. Each game is asked in its own
// words (a2s.ts, idtech3.ts).
import type { ListedGame } from "@nostalgia/protocol";
import { cs16, dod, goldSrc, hldm } from "./a2s";
import { et, idTech3, openarena, quake3 } from "./idtech3";

export type Probe = {
  game: ListedGame;
  /** Round trip of the first answer, in milliseconds. */
  ping: number;
  name: string;
  map: string;
  players: number;
  slots: number;
  bots: number;
  /** It says players need a password. */
  locked?: true;
};

export type ProbedPlayer = { name: string; score: number; seconds: number };

type Asks = {
  probe(host: string, port: number, timeout?: number): Promise<Probe | undefined>;
  probePlayers(host: string, port: number, timeout?: number): Promise<ProbedPlayer[] | undefined>;
};
const GAMES: Record<ListedGame, Asks> = { cs16, quake3, hldm, dod, et, openarena };
/** Each way to ask, once: a server whose game isn't known is asked in every one. */
const WAYS: readonly Asks[] = [goldSrc, idTech3];

/** The first answer of those that come; undefined once none has. */
async function first<T>(asked: Promise<T | undefined>[]): Promise<T | undefined> {
  const answered = asked.map(async (one) => (await one) ?? Promise.reject(Error("No answer")));
  return Promise.any(answered).catch(() => undefined);
}

/** Asks the server as `game`. A server whose game isn't known (one the site doesn't list) is asked as each. */
export const probeServer = (host: string, port: number, game?: ListedGame, timeout?: number) =>
  game ? GAMES[game].probe(host, port, timeout) : first(WAYS.map(({ probe }) => probe(host, port, timeout)));

export const probePlayers = (host: string, port: number, game?: ListedGame, timeout?: number) =>
  game
    ? GAMES[game].probePlayers(host, port, timeout)
    : first(WAYS.map((asks) => asks.probePlayers(host, port, timeout)));
