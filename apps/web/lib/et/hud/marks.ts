// Who and what is where around the player, as our engine tells it for each snapshot (onMarks): the own side, what the
// game's compass would point to, and where a field ops has asked for artillery.
import { headingOf, type Place } from "./numbers";

export interface Mate extends Place {
  client: number;
  /** Where they look; null: not known. */
  heading: number | null;
  /** Null: not known, or they wait. */
  health: number | null;
  state: "up" | "wounded" | "waits";
  carries: boolean;
  disguised: boolean;
  shielded: boolean;
  weapon: number;
  spawnPoint: number;
  team: number;
  /** In the server's snapshot: their place is exact. */
  inSight: boolean;
  /** The server has said where they are. */
  placed: boolean;
  calls: "medic" | "ammo" | "voice" | null;
  types: boolean;
  /** In the player's own fireteam, and picked in its list. */
  own: boolean;
  picked: boolean;
  stalls: boolean;
}

export type MarkKind = "blowUp" | "build" | "vehicle" | "brokenVehicle" | "trap" | "carry";
export type MarkSign = "other" | "attack" | "defend" | "destroy" | "build" | "escort" | "gather" | "red" | "blue";

export interface Mark extends Place {
  kind: MarkKind;
  entity: number;
  team: number;
  /** Index of the place among the map's (configstrings 769 and 787), or -1. */
  place: number;
  sign: MarkSign;
  satchel: boolean;
}

export interface Request extends Place {
  client: number;
  time: number;
}

export type Marks = Readonly<{
  time: number;
  mates: readonly Mate[];
  marks: readonly Mark[];
  requests: readonly Request[];
}>;
export const NO_MARKS: Marks = { time: 0, mates: [], marks: [], requests: [] };

const VERSION = 1;
const HEADER = 5;
const MATE = 11;
const MARK = 9;
const REQUEST = 5;
const FLAG = {
  inSight: 1,
  calls: 2,
  medic: 4,
  ammo: 8,
  types: 16,
  wounded: 32,
  own: 64,
  picked: 128,
  stalls: 256,
  unplaced: 512,
};
/** PW_*: what somebody has on them, as bits. */
export const POWER = { shield: 1 << 1, red: 1 << 5, blue: 1 << 6, disguised: 1 << 7 } as const;
const KINDS: readonly MarkKind[] = ["blowUp", "build", "vehicle", "brokenVehicle", "trap", "carry"];
const MARK_SIGNS: readonly MarkSign[] = [
  "other",
  "attack",
  "defend",
  "destroy",
  "build",
  "escort",
  "gather",
  "red",
  "blue",
];

function readMate(v: ArrayLike<number>, at: number): Mate {
  const flags = v[at + 9]!;
  const powers = v[at + 6]!;
  const health = v[at + 5]!;
  const yaw = v[at + 4]!;
  const has = (flag: number) => (flags & flag) !== 0;
  const state = health === -1 ? "waits" : health === 0 || has(FLAG.wounded) ? "wounded" : "up";
  return {
    client: v[at]!,
    x: v[at + 1]!,
    y: v[at + 2]!,
    z: v[at + 3]!,
    heading: yaw < 0 ? null : headingOf(yaw),
    health: state === "up" && health > 0 ? health : null,
    state,
    carries: (powers & (POWER.red | POWER.blue)) !== 0,
    disguised: (powers & POWER.disguised) !== 0,
    shielded: (powers & POWER.shield) !== 0,
    weapon: v[at + 7]!,
    spawnPoint: v[at + 8]!,
    team: v[at + 10]!,
    inSight: has(FLAG.inSight),
    placed: !has(FLAG.unplaced),
    calls: has(FLAG.medic) ? "medic" : has(FLAG.ammo) ? "ammo" : has(FLAG.calls) ? "voice" : null,
    types: has(FLAG.types),
    own: has(FLAG.own),
    picked: has(FLAG.picked),
    stalls: has(FLAG.stalls),
  };
}

const readMark = (v: ArrayLike<number>, at: number): Mark => ({
  kind: KINDS[v[at]! - 1] ?? "blowUp",
  entity: v[at + 1]!,
  x: v[at + 2]!,
  y: v[at + 3]!,
  z: v[at + 4]!,
  team: v[at + 5]!,
  place: v[at + 6]!,
  sign: MARK_SIGNS[v[at + 7]!] ?? "other",
  satchel: v[at + 8] === 1,
});

const readRequest = (v: ArrayLike<number>, at: number): Request => ({
  client: v[at]!,
  x: v[at + 1]!,
  y: v[at + 2]!,
  z: v[at + 3]!,
  time: v[at + 4]!,
});

/** The marks, or null for those of an engine this page doesn't know, or cut short. */
export function readMarks(values: ArrayLike<number>): Marks | null {
  if (values[0] !== VERSION || values.length < HEADER) return null;
  const [, time, mates, marks, requests] = Array.from({ length: HEADER }, (_, i) => values[i]!) as [
    number,
    number,
    number,
    number,
    number,
  ];
  if (values.length < HEADER + mates * MATE + marks * MARK + requests * REQUEST) return null;
  const rows = <T>(count: number, from: number, size: number, read: (v: ArrayLike<number>, at: number) => T): T[] =>
    Array.from({ length: count }, (_, i) => read(values, from + i * size));
  const markStart = HEADER + mates * MATE;
  return {
    time,
    mates: rows(mates, HEADER, MATE, readMate),
    marks: rows(marks, markStart, MARK, readMark),
    requests: rows(requests, markStart + marks * MARK, REQUEST, readRequest),
  };
}
