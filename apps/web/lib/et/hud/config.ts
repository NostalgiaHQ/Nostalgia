// The texts an ET: Legacy server keeps for everybody (configstrings), each read into what it says.
import { type ClassName, classOf, type Side, sideOf } from "./classes";
import { type Levels, readDigits, type Skill, SKILLS, THRESHOLDS } from "./skills";
import { plain, readInfo, whole } from "./text";

/** Their numbers (bg_public.h). */
export const CS = {
  rules: 0,
  voteTime: 6,
  voteText: 7,
  voteYes: 8,
  voteNo: 9,
  began: 11,
  objectives: 13,
  winner: 14,
  states: 15,
  axisMain: 25,
  alliesMain: 26,
  movers: 28,
  buildings: 29,
  toggles: 32,
  ended: 36,
  awards: 37,
  chargeTimes: 38,
  limits: 43,
  levels: 44,
  players: 689,
  starts: 753,
  placeNames: 769,
  places: 787,
  afterPlaces: 805,
  fireteams: 893,
  afterFireteams: 905,
} as const;
export const MAX_PLAYERS = CS.starts - CS.players;
const MAX_STARTS = CS.placeNames - CS.starts;
const MAX_PLACES = CS.places - CS.placeNames;

export interface Player {
  client: number;
  name: string;
  /** team_t: 3 only watches. */
  team: number;
  /** Null for an enemy: only the server knows. */
  cls: ClassName | null;
  nextCls: ClassName | null;
  rank: number | null;
  medals: Levels | null;
  skills: Levels | null;
  weapon: number;
  nextWeapon: number;
  second: number;
  nextSecond: number;
  /** Whose uniform they wear, or null. */
  disguisedAs: number | null;
  bot: boolean;
  referee: boolean;
  muted: boolean;
}

export function readPlayer(client: number, text: string): Player | null {
  if (!text) return null;
  const info = readInfo(text);
  const cls = info.c === undefined ? null : classOf(whole(info.c, -1));
  const uniform = whole(info.dn, -1);
  return {
    client,
    name: plain(info.n ?? "") || "?",
    team: whole(info.t, 3),
    cls,
    nextCls: info.lc === undefined ? cls : classOf(whole(info.lc, -1)),
    rank: info.r === undefined ? null : whole(info.r),
    medals: info.m === undefined || cls === null ? null : readDigits(info.m),
    skills: info.s === undefined ? null : readDigits(info.s),
    weapon: whole(info.w),
    nextWeapon: whole(info.lw),
    second: whole(info.sw),
    nextSecond: whole(info.lsw),
    disguisedAs: uniform < 0 ? null : uniform,
    // Omni-Bot marks its bots as such in the scores only; the engine's own have a skill.
    bot: info.skill !== undefined,
    referee: whole(info.ref) > 0,
    muted: whole(info.mu) > 0,
  };
}

/** A place a side starts from. */
export interface Start {
  /** As the server and the engine count: from 1. 0 is the server's own choice. */
  id: number;
  name: string;
  x: number;
  y: number;
  z: number | null;
  side: Side | null;
  closed: boolean;
  players: number;
}
const CLOSED = 256;

export function readStart(id: number, text: string): Start | null {
  const info = readInfo(text);
  if (!info.s) return null;
  const team = whole(info.t);
  return {
    id,
    name: plain(info.s),
    x: whole(info.x),
    y: whole(info.y),
    z: info.z === undefined ? null : whole(info.z),
    side: sideOf(team & ~CLOSED),
    closed: (team & CLOSED) !== 0,
    players: whole(info.c),
  };
}

/** A place of the map with something to do: a wall, a pump, a command post. */
export interface Spot {
  index: number;
  /** The name with its article, as the game says it in a sentence ("the Old Wall"). */
  said: string;
  name: string;
  entity: number;
  x: number;
  y: number;
  z: number;
  /** The objectives of the map's own list it stands for, counted from 1. */
  objectives: readonly number[];
  /** One of the match's main objectives. */
  main: boolean;
  /** The Axis' own: the Allies blow it up. */
  destroy: boolean;
  /** The Allies' own: they build it. A place that both have, or neither, belongs to nobody. */
  build: boolean;
  /** Something that drives. The place moves with it. */
  vehicle: boolean;
  cabinet: boolean;
  post: boolean;
}
const SPOT = { destroy: 1, build: 2, vehicle: 8, main: 16, cabinet: 32, post: 64 };

export function readSpot(index: number, text: string, said: string): Spot | null {
  if (!text) return null;
  const info = readInfo(text);
  const flags = whole(info.s);
  const bits = whole(info.o);
  return {
    index,
    said: plain(said),
    name: plain(info.n ?? "") || plain(said),
    entity: whole(info.e, -1),
    x: whole(info.x),
    y: whole(info.y),
    z: whole(info.z),
    objectives: Array.from({ length: 31 }, (_, i) => i + 1).filter((n) => (bits >>> (n - 1)) & 1),
    main: (flags & SPOT.main) !== 0,
    destroy: (flags & SPOT.destroy) !== 0,
    build: (flags & SPOT.build) !== 0,
    vehicle: (flags & SPOT.vehicle) !== 0,
    cabinet: (flags & SPOT.cabinet) !== 0,
    post: (flags & SPOT.post) !== 0,
  };
}

export interface Fireteam {
  /** Its place among the server's twelve, from 0. */
  slot: number;
  name: string;
  leader: number;
  closed: boolean;
  clients: readonly number[];
}
/** The names of a side's six, by the game's numbers. */
const FIRETEAM_NAMES: Readonly<Record<Side, readonly string[]>> = {
  allies: ["Able", "Baker", "Charlie", "Dog", "Easy", "Fox"],
  axis: ["Anton", "Bruno", "Casar", "Dora", "Emil", "Fritz"],
};
/** The most who fit in one. */
export const FIRETEAM_SIZE = 6;

/** `c` has 16 hexadecimal digits, a bit for each player: 32 to 63 first, then 0 to 31. */
const clientsOf = (digits: string): number[] => {
  const found: number[] = [];
  Array.from(digits.padStart(16, "0").slice(-16))
    .toReversed()
    .forEach((digit, i) => {
      const bits = Number.parseInt(digit, 16) || 0;
      for (let bit = 0; bit < 4; bit++) if ((bits >> bit) & 1) found.push(i * 4 + bit);
    });
  return found;
};

/** `sideOfPlayer`: the name depends on the side, which the leader's is. */
export function readFireteam(
  slot: number,
  text: string,
  sideOfPlayer: (client: number) => Side | null,
): Fireteam | null {
  const info = readInfo(text);
  const id = whole(info.id, -1);
  if (id < 0) return null;
  const leader = whole(info.l, -1);
  return {
    slot,
    name: FIRETEAM_NAMES[sideOfPlayer(leader) ?? "allies"][id] ?? `Team ${id + 1}`,
    leader,
    closed: whole(info.p) !== 0,
    clients: clientsOf(info.c ?? ""),
  };
}

/** What is done with each objective, counted from 1. */
export type Outcome = "done" | "failed" | null;
export function readStates(text: string, side: Side): readonly Outcome[] {
  const info = readInfo(text);
  const made: Outcome[] = [];
  for (let n = 1; info[`a${n}`] !== undefined || info[`x${n}`] !== undefined; n++) {
    const state = whole(info[`${side === "axis" ? "x" : "a"}${n}`]);
    made.push(state === 1 ? "done" : state === 2 ? "failed" : null);
  }
  return made;
}

/** How many of a side may be something. Null: as many as want. */
export interface Limit {
  /** For a side of so many players, oneself among them. */
  of(players: number): number;
}
/** -1 none; 3 three; 50% half of the side, rounded up; 50%- rounded down. The server's texts have a dot for %. */
export function readLimit(text: string | undefined): Limit | null {
  const found = /^(\d+)([%.])?(-)?$/.exec(text ?? "");
  if (!found) return null;
  const number = Number(found[1]);
  if (!found[2]) return { of: () => number };
  const round = found[3] ? Math.floor : Math.ceil;
  return { of: (players) => round((players * number) / 100) };
}

/** The XP for the four levels of each skill: `\bs\20,50,90,140…`. -1: this level is off. */
const LEVEL_KEYS: Readonly<Record<string, Skill>> = {
  bs: "battlesense",
  en: "engineering",
  md: "firstaid",
  fo: "signals",
  lw: "lightweapons",
  sd: "heavyweapons",
  cv: "disguise",
};
export function readThresholds(text: string): Readonly<Record<Skill, readonly number[]>> {
  const info = readInfo(text);
  const made = Object.fromEntries(SKILLS.map((skill) => [skill, [...THRESHOLDS] as readonly number[]]));
  for (const [key, skill] of Object.entries(LEVEL_KEYS)) {
    const list = info[key]?.split(",").map((n) => whole(n, -1));
    if (list?.length === THRESHOLDS.length) made[skill] = list;
  }
  return made as Record<Skill, readonly number[]>;
}

export interface Vote {
  /** The server's time when it began. */
  began: number;
  text: string;
  yes: number;
  no: number;
}
/** How long a vote is open. */
export const VOTE_MS = 30_000;

/** Reads what all configstrings say together. Each part is read again only when its own strings are others. */
export type Strings = ReadonlyMap<number, string>;

export const vote = (strings: Strings): Vote | null => {
  const began = strings.get(CS.voteTime);
  if (!began || !strings.get(CS.voteText)) return null;
  return {
    began: whole(began),
    text: plain(strings.get(CS.voteText)!),
    yes: whole(strings.get(CS.voteYes)),
    no: whole(strings.get(CS.voteNo)),
  };
};

const listOf = <T>(count: number, read: (i: number) => T | null): T[] =>
  Array.from({ length: count }, (_, i) => read(i)).filter((item) => item !== null);

export const starts = (strings: Strings): Start[] =>
  listOf(MAX_STARTS, (i) => readStart(i + 1, strings.get(CS.starts + i) ?? ""));
export const spots = (strings: Strings): Spot[] =>
  listOf(MAX_PLACES, (i) => readSpot(i, strings.get(CS.places + i) ?? "", strings.get(CS.placeNames + i) ?? ""));
export const fireteams = (strings: Strings, sideOfPlayer: (client: number) => Side | null): Fireteam[] =>
  listOf(CS.afterFireteams - CS.fireteams, (i) => readFireteam(i, strings.get(CS.fireteams + i) ?? "", sideOfPlayer));
/** Who won: a side, "nobody", or null while it is not said. */
export const winner = (strings: Strings): Side | "nobody" | null => {
  const text = readInfo(strings.get(CS.winner) ?? "").w;
  if (text === undefined) return null;
  const number = whole(text, -1);
  return number < 0 ? "nobody" : (sideOf(number + 1) ?? "nobody");
};
