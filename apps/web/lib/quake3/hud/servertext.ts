// What the server's lines say, as the engine passes them to the page: the match's settings ("config strings"), and
// commands for the game's code, such as chat and the scores. Pure, so it is unit tested.
import { plainText } from "./names";

/** Config strings the HUD reads (bg_public.h, CS_*). -1 is the engine's own: a new map, so everything before is old. */
export const CONFIG = {
  reset: -1,
  rules: 0,
  warmup: 5,
  first: 6,
  second: 7,
  voteEnds: 8,
  vote: 9,
  voteYes: 10,
  voteNo: 11,
  started: 21,
  players: 544,
} as const;
export const MAX_PLAYERS = 64;
/** The first or second score when there is no such player. */
const NOBODY = -9999;

/** A command's words. One in quotes may have spaces and lines in it. */
export function words(line: string): string[] {
  return Array.from(line.matchAll(/"([^"]*)"?|[^\s"]+/g), (found) => found[1] ?? found[0]);
}

/** The game's \key\value\key\value lines. */
export function info(text: string): Map<string, string> {
  const parts = text.replace(/^\\/, "").split("\\");
  const read = new Map<string, string>();
  for (let i = 0; i + 1 < parts.length; i += 2) read.set(parts[i]!.toLowerCase(), parts[i + 1]!);
  return read;
}

export const number = (text: string | undefined): number => {
  const value = Number.parseInt(text ?? "", 10);
  return Number.isFinite(value) ? value : 0;
};
/** A score from the config strings, or null when no player has it. */
export const scoreIn = (text: string): number | null => (text === "" || number(text) === NOBODY ? null : number(text));

/** g_gametype, for the modes with a HUD of ours. The game calls the duel "Tournament". */
export const GAME = { freeForAll: 0, duel: 1 } as const;

export type Rules = {
  /** g_gametype. */
  type: number;
  frags: number;
  minutes: number;
  map: string;
  server: string;
};
export function readRules(text: string): Rules {
  const read = info(text);
  return {
    type: number(read.get("g_gametype")),
    frags: number(read.get("fraglimit")),
    minutes: number(read.get("timelimit")),
    map: read.get("mapname") ?? "",
    server: plainText(read.get("sv_hostname") ?? ""),
  };
}

export type Player = {
  name: string;
  /** The head's folder and its variant ("sarge/default"), whose picture the game's packs have. */
  head: string;
  spectator: boolean;
  /** Duels won and lost since they joined. */
  wins: number;
  losses: number;
};
export function readPlayer(text: string): Player | null {
  const read = info(text);
  const name = plainText(read.get("n") ?? "");
  if (!read.size) return null;
  return {
    name: name || "Player",
    head: (read.get("hmodel") || read.get("model") || "sarge").toLowerCase(),
    spectator: read.get("t") === "3",
    wins: number(read.get("w")),
    losses: number(read.get("l")),
  };
}

/** A line of chat. `name` is null for the server's own. */
export type Said = { name: string | null; text: string };
/** The game marks the end of the name with character 25 and a colon, so nobody can say a line in another's name. */
export function readChat(text: string): Said {
  const end = text.indexOf("\u0019: ");
  if (end < 0) return { name: null, text: plainText(text) };
  return {
    name: plainText(text.slice(0, end)).replace(/^[([](.*?)[)\]]$/, "$1"),
    text: plainText(text.slice(end + 3)),
  };
}

export type Row = {
  client: number;
  score: number;
  /** -1 while they connect. */
  ping: number;
  minutes: number;
  accuracy: number;
  medals: { impressive: number; excellent: number; humiliation: number };
};
const ROW = 14;
/** The answer to `score`: every player, the best first. */
export function readScores(args: readonly string[]): Row[] {
  const count = Math.min(number(args[0]), MAX_PLAYERS);
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const at = args.slice(3 + i * ROW, 3 + (i + 1) * ROW).map(number);
    // The server cuts a list that is too long for a packet.
    if (at.length < ROW) break;
    rows.push({
      client: at[0]!,
      score: at[1]!,
      ping: at[2]!,
      minutes: at[3]!,
      accuracy: at[6]!,
      medals: { impressive: at[7]!, excellent: at[8]!, humiliation: at[9]! },
    });
  }
  return rows;
}
