// Tower Defence as the server's plugin tells it (apps/server/native/plugins/nostalgia_td.sma, tell_pages): the match, the
// turrets and the creatures, each in a line of the game's status text that no game uses. Numbers come as letters from
// "#" up, and places as two letters each: units east and south of the map's north-west corner. Pure, so it is unit tested.
import { CREATURE_KINDS, type CreatureKind, TURRET_KINDS, type TurretKind } from "@nostalgia/protocol/towerDefence";

export const TD_LINES = { match: 20, turrets: 21, creatures: 22 } as const;
export const isTdLine = (line: number): boolean => line >= TD_LINES.match && line <= TD_LINES.creatures;

const FIRST_LETTER = 35;
const LETTERS = 90;
const PHASES = ["waiting", "build", "fight", "won", "lost"] as const;
/** What is added to the corner's place, which is west of the map's middle, to send it. */
const CORNER_SHIFT = 4000;
/** How long a creature's mark takes to where the server last said: the time between two tellings. */
const GLIDE_MS = 200;

export type TdPhase = (typeof PHASES)[number];
/** A place in the map's units: x east, y north. */
export type Place = { x: number; y: number };
export type TdTurret = { kind: TurretKind; level: number; col: number; row: number };
export type TdCreature = {
  kind: CreatureKind;
  /** POWERS' bits. */
  powers: number;
  /** Tenths of its health that are left, 1 to 9. */
  health: number;
  from: Place;
  to: Place;
  at: number;
};
export type Td = {
  phase: TdPhase;
  wave: number;
  lives: number;
  /** The map's north-west corner, and the middles of the portal and of the crystal. */
  corner: Place;
  portal: Place;
  crystal: Place;
  turrets: readonly TdTurret[];
  /** By the server's slot for each. */
  creatures: Readonly<Record<number, TdCreature>>;
};

/** Reads letters one by one; 0 past the end. */
function reader(text: string) {
  let at = 0;
  const one = () => {
    const code = at < text.length ? text.charCodeAt(at) - FIRST_LETTER : 0;
    at++;
    return Math.min(LETTERS - 1, Math.max(0, code));
  };
  return { one, two: () => one() * LETTERS + one(), more: (count: number) => at + count <= text.length };
}

const START: Td = {
  phase: "waiting",
  wave: 0,
  lives: 0,
  corner: { x: 0, y: 0 },
  portal: { x: 0, y: 0 },
  crystal: { x: 0, y: 0 },
  turrets: [],
  creatures: {},
};

function readMatch(td: Td, text: string): Td {
  const { one, two } = reader(text);
  const phase = PHASES[one()] ?? "waiting";
  const wave = one() * 10 + one();
  const lives = one();
  const places = [two(), two(), two(), two()] as const;
  const corner = { x: two() - CORNER_SHIFT, y: two() - CORNER_SHIFT };
  const place = (east: number, south: number): Place => ({ x: corner.x + east, y: corner.y - south });
  return {
    ...td,
    phase,
    wave,
    lives,
    corner,
    portal: place(places[0], places[1]),
    crystal: place(places[2], places[3]),
  };
}

/** The turrets come in as many texts as they need: the first letter is the text's number, and 0 starts afresh. */
function readTurrets(td: Td, text: string): Td {
  const { one, more } = reader(text);
  const turrets: TdTurret[] = one() === 0 ? [] : [...td.turrets];
  while (more(3)) {
    const [col, row, what] = [one(), one(), one()];
    const kind = TURRET_KINDS[Math.floor(what / 10)];
    if (kind) turrets.push({ kind, level: (what % 10) + 1, col, row });
  }
  return { ...td, turrets };
}

/** Where a creature is drawn at `now`. */
export function creatureAt({ from, to, at }: TdCreature, now: number): Place {
  const t = Math.min(1, Math.max(0, (now - at) / GLIDE_MS));
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

/** Farther than any creature walks between two tellings: another one has taken its slot. */
const JUMP = 200;

function readCreatures(td: Td, text: string, now: number): Td {
  const { one, two, more } = reader(text);
  const creatures: Record<number, TdCreature> = {};
  while (more(7)) {
    const [slot, what, state] = [one(), one(), one()];
    const to = { x: td.corner.x + two(), y: td.corner.y - two() };
    const kind = CREATURE_KINDS[what];
    if (!kind) continue;
    const before = td.creatures[slot];
    const was = before && before.kind === kind ? creatureAt(before, now) : to;
    const from = Math.hypot(was.x - to.x, was.y - to.y) < JUMP ? was : to;
    creatures[slot] = { kind, powers: Math.floor(state / 10), health: state % 10, from, to, at: now };
  }
  return { ...td, creatures };
}

/** One of the plugin's lines into the match; the first one of any kind starts it. */
export function readTdLine(td: Td | null, line: number, text: string, now: number): Td {
  const before = td ?? START;
  if (line === TD_LINES.match) return readMatch(before, text);
  if (line === TD_LINES.turrets) return readTurrets(before, text);
  return readCreatures(before, text, now);
}
