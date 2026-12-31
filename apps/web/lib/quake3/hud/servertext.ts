// What the server's lines say, as the engine passes them to the page: the match's settings ("config strings"), and
// commands for the game's code, such as chat and the scores. Pure, so it is unit tested.
import type { QUAKE3_MODES } from "@nostalgia/protocol";
import { FLAG_POWERUP, type Medal, plainText, type Powerup, POWERUPS, type Weapon, weaponOf } from "./names";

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
  /** Where both flags are, in Capture the Flag. */
  flags: 23,
  players: 544,
  /** The names of the map's places, by number. */
  places: 608,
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

/** g_gametype. The game calls the duel "Tournament". */
export const GAME = { freeForAll: 0, duel: 1, team: 3, flags: 4 } as const;
/** Whether the mode has a red and a blue team. */
export const isTeamGame = (rules: Rules | null): boolean => rules !== null && rules.type >= GAME.team;

type Quake3Mode = (typeof QUAKE3_MODES)[number];
const MODES: Readonly<Record<number, Quake3Mode>> = {
  [GAME.duel]: "q3duel",
  [GAME.team]: "q3tdm",
  [GAME.flags]: "q3ctf",
};
/** The mode by the name every page knows it by. */
export const modeOf = (rules: Rules | null): Quake3Mode => MODES[rules?.type ?? GAME.freeForAll] ?? "q3ffa";

export const SIDES = ["red", "blue"] as const;
export type Side = (typeof SIDES)[number];
export const SIDE_NAMES: Readonly<Record<Side, string>> = { red: "Red", blue: "Blue" };
export const otherSide = (side: Side): Side => (side === "red" ? "blue" : "red");

export type Rules = {
  /** g_gametype. */
  type: number;
  frags: number;
  /** Flag captures, which end a Capture the Flag instead of frags. */
  captures: number;
  minutes: number;
  map: string;
  server: string;
};
export function readRules(text: string): Rules {
  const read = info(text);
  return {
    type: number(read.get("g_gametype")),
    frags: number(read.get("fraglimit")),
    captures: number(read.get("capturelimit")),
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
  /** Their team, in the modes that have them. */
  side: Side | null;
  /** Duels won and lost since they joined. */
  wins: number;
  losses: number;
};
/** Everyone wears their team's colours. A head that only the mission pack has, as `*james`, shows as Sarge's. */
function teamHead(head: string, side: Side): string {
  const folder = head.split("/")[0]!;
  return `${folder.startsWith("*") || folder === "james" || folder === "janet" ? "sarge" : folder}/${side}`;
}

export function readPlayer(text: string): Player | null {
  const read = info(text);
  const name = plainText(read.get("n") ?? "");
  if (!read.size) return null;
  const side = SIDES[number(read.get("t")) - 1] ?? null;
  const head = (read.get("hmodel") || read.get("model") || "sarge").toLowerCase();
  return {
    name: name || "Player",
    head: side ? teamHead(head, side) : head,
    spectator: read.get("t") === "3",
    side,
    wins: number(read.get("w")),
    losses: number(read.get("l")),
  };
}

/** A line of chat. `name` is null for the server's own. One to the team may say where its player is. */
export type Said = { name: string | null; text: string; team?: true; place?: string };
/** Who speaks to their team, "(name) (place)", or to one player, "[name]". The name itself may have brackets in it. */
// oxlint-disable-next-line no-control-regex -- the game marks the parts with character 25
const PRIVATELY = /^\u0019([([])(.*?)\u0019[)\]](?: \((.*)\))?$/;
/** Whether someone wrote the line, a player or the host, whose lines the game puts under "console". */
export const isWritten = ({ name, text }: Said): boolean => name !== null || text.startsWith("console: ");
/** The game marks the end of the name with character 25 and a colon, so nobody can say a line in another's name. */
export function readChat(text: string): Said {
  const end = text.indexOf("\u0019: ");
  if (end < 0) return { name: null, text: plainText(text) };
  const [, bracket, name, place] = PRIVATELY.exec(text.slice(0, end)) ?? [];
  return {
    name: plainText(name ?? text.slice(0, end)),
    text: plainText(text.slice(end + 3)),
    ...(bracket === "(" && { team: true }),
    ...(place && { place: plainText(place) }),
  };
}

export type Row = {
  client: number;
  score: number;
  /** -1 while they connect. */
  ping: number;
  minutes: number;
  accuracy: number;
  medals: Readonly<Record<Medal, number>>;
  /** The flag they have. */
  flag: Side | null;
};
/** Where the list starts in the answer, after the count and the teams' scores, and how many numbers each player has. */
export type ScoreLayout = { first: number; row: number };
const LAYOUT: ScoreLayout = { first: 3, row: 14 };
/** The answer to `score`: every player, the best first. */
export function readScores(args: readonly string[], { first, row }: ScoreLayout = LAYOUT): Row[] {
  const count = Math.min(number(args[0]), MAX_PLAYERS);
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const at = args.slice(first + i * row, first + (i + 1) * row).map(number);
    // The server cuts a list that is too long for a packet.
    if (at.length < row) break;
    rows.push({
      client: at[0]!,
      score: at[1]!,
      ping: at[2]!,
      minutes: at[3]!,
      accuracy: at[6]!,
      medals: {
        impressive: at[7]!,
        excellent: at[8]!,
        humiliation: at[9]!,
        defence: at[10]!,
        assist: at[11]!,
        capture: at[13]!,
      },
      flag: SIDES.find((_, i) => at[5]! & (1 << (FLAG_POWERUP + i))) ?? null,
    });
  }
  return rows;
}

/** What a player's team knows of them, once a second. */
export type Mate = {
  /** The number of the map's place they are at, whose name is in the config strings; 0 for none. */
  place: number;
  health: number;
  armour: number;
  weapon: Weapon | null;
  powerups: readonly Powerup[];
};
const MATE = 6;
/** The answer to a player whose game asks for their team ("tinfo"): everyone on it, the player too. */
export function readMates(args: readonly string[]): Map<number, Mate> {
  const count = Math.min(number(args[0]), MAX_PLAYERS);
  const mates = new Map<number, Mate>();
  for (let i = 0; i < count; i++) {
    const at = args.slice(1 + i * MATE, 1 + (i + 1) * MATE).map(number);
    if (at.length < MATE) break;
    const powerups = POWERUPS.filter((_, kind) => at[5]! & (1 << (kind + 1)));
    mates.set(at[0]!, { place: at[1]!, health: at[2]!, armour: at[3]!, weapon: weaponOf(at[4]!), powerups });
  }
  return mates;
}
