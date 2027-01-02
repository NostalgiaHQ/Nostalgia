// Tower Defence as the server's plugin tells it (apps/server/native/plugins/nostalgia_td.sma, tell_pages): the match, the
// turrets and the creatures, each in a line of the game's status text that no game uses. Numbers come as letters from
// "#" up, and places as two letters each: units east and south of the map's north-west corner. Pure, so it is unit tested.
import {
  type Cell,
  CREATURE_KINDS,
  type CreatureKind,
  GROUND_STEP,
  type Puddle,
  PUDDLE_SHAPES,
  RULE_SET_NAMES,
  RULE_SETS,
  type RuleSet,
  TURRET_KINDS,
  type TurretKind,
} from "@nostalgia/protocol/towerDefence";

export const TD_LINES = {
  match: 20,
  turrets: 21,
  creatures: 22,
  me: 23,
  plan: 24,
  puddles: 25,
  levels: 26,
  crate: 27,
} as const;
export const isTdLine = (line: number): boolean => line >= TD_LINES.match && line <= TD_LINES.crate;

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
/** `mine`: ours to sell. */
export type TdTurret = { kind: TurretKind; level: number; col: number; row: number; mine: boolean };
/** What is ours alone. */
export type TdMe = {
  /** When the time to build is over, in the page's own time; null while nobody builds. */
  endsAt: number | null;
  ready: boolean;
  /** The builder's tablet is in our hands. */
  tool: boolean;
  /** We push and get nowhere: the server lets us out when asked. */
  stuck: boolean;
  experience: number;
  /** How many players are ready, and of how many. */
  readyCount: number;
  players: number;
};
/**
 * A wall, floor that stays clear, floor a turret can stand on, a place for a turret beside the way, and open air, which
 * shots pass over (the plugin's plan_here).
 */
export const SQUARE = { wall: 0, clear: 1, open: 2, place: 3, air: 4 } as const;
export const isFloorKind = (kind: number): boolean => kind === SQUARE.clear || kind === SQUARE.open;
export type TdPlan = {
  cols: number;
  rows: number;
  squares: readonly number[];
  /** How high the ground is at each square's middle, and which squares are ramps; none on a map that is level. */
  heights?: readonly number[];
  ramps?: ReadonlySet<number>;
};
/** The supply crate: on its way down or on the ground, over which square, and since when there is one. */
export type TdCrate = { falling: boolean; cell: Cell; since: number };
/** Experience just earned, added up while more comes. */
export type TdGain = { amount: number; at: number; id: number };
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
  /** When the phase, or the wave in it, began. */
  since: number;
  wave: number;
  lives: number;
  /** The map's north-west corner, and the middles of the portal and of the crystal. */
  corner: Place;
  portal: Place;
  crystal: Place;
  turrets: readonly TdTurret[];
  /** By the server's slot for each. */
  creatures: Readonly<Record<number, TdCreature>>;
  me: TdMe;
  gain: TdGain | null;
  /** The map's floor plan; null until it has come. */
  plan: TdPlan | null;
  puddles: readonly Puddle[];
  crate: TdCrate | null;
  /** What the map plays by. */
  rules: RuleSet;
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
  since: 0,
  wave: 0,
  lives: 0,
  corner: { x: 0, y: 0 },
  portal: { x: 0, y: 0 },
  crystal: { x: 0, y: 0 },
  turrets: [],
  creatures: {},
  me: { endsAt: null, ready: false, tool: false, stuck: false, experience: 0, readyCount: 0, players: 0 },
  gain: null,
  plan: null,
  puddles: [],
  crate: null,
  rules: RULE_SETS.usual,
};

function readMatch(td: Td, text: string, now: number): Td {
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
    since: phase === td.phase && wave === td.wave ? td.since : now,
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
  while (more(4)) {
    const [col, row, what, level] = [one(), one(), one(), one()];
    const kind = TURRET_KINDS[Math.floor(what / 2)];
    if (kind) turrets.push({ kind, level, col, row, mine: what % 2 === 1 });
  }
  return { ...td, turrets };
}

/** The server counts whole seconds: a new count that fits the end we have leaves it alone, so the clock doesn't jump. */
const CLOCK_SLACK_MS = 1500;
/** Experience that comes this soon after more of it is added to it. */
export const GAIN_MS = 1600;

function readMe(td: Td, text: string, now: number): Td {
  const { one } = reader(text);
  const [seconds, flags] = [one(), one()];
  const experience = (one() * LETTERS + one()) * LETTERS + one();
  const ends = now + seconds * 1000;
  const before = td.me.endsAt;
  const endsAt =
    td.phase !== "build" && !seconds
      ? null
      : before !== null && Math.abs(before - ends) < CLOCK_SLACK_MS
        ? before
        : ends;
  const me: TdMe = {
    endsAt,
    ready: (flags & 1) !== 0,
    tool: (flags & 2) !== 0,
    stuck: (flags & 4) !== 0,
    experience,
    readyCount: one(),
    players: one(),
  };
  const more = experience - td.me.experience;
  // The first count after joining, and a new match's nothing, are no gains.
  if (more <= 0 || td.me.players === 0) return { ...td, me, gain: more < 0 ? null : td.gain };
  const last = td.gain && now - td.gain.at < GAIN_MS ? td.gain : null;
  return { ...td, me, gain: { amount: more + (last?.amount ?? 0), at: now, id: last?.id ?? (td.gain?.id ?? 0) + 1 } };
}

/**
 * Runs along the plan: how many squares, and what they are. It comes in parts like the turrets: the first letter is the
 * part's number, and the first part has the plan's width and the map's rules.
 */
function readPlan(td: Td, text: string): Td {
  const { one, more } = reader(text);
  const first = one() === 0;
  const cols = first ? one() : (td.plan?.cols ?? 0);
  const rules = first ? RULE_SETS[RULE_SET_NAMES[one()] ?? "usual"] : td.rules;
  const squares: number[] = first ? [] : [...(td.plan?.squares ?? [])];
  while (more(2)) {
    const [run, what] = [one(), one()];
    for (let i = 0; i < run; i++) squares.push(what);
  }
  return cols ? { ...td, rules, plan: { cols, rows: Math.floor(squares.length / cols), squares } } : td;
}

const RAMP_LETTER = 36;
/** Runs along the plan: how many squares, and their level. Parts as the plan's, which comes first. */
function readLevels(td: Td, text: string): Td {
  if (!td.plan) return td;
  const { one, more } = reader(text);
  const first = one() === 0;
  const heights = first ? [] : [...(td.plan.heights ?? [])];
  const ramps = new Set(first ? [] : td.plan.ramps);
  while (more(2)) {
    const [run, what] = [one(), one()];
    for (let i = 0; i < run; i++) {
      if (what >= RAMP_LETTER) ramps.add(heights.length);
      heights.push((what % RAMP_LETTER) * GROUND_STEP);
    }
  }
  return { ...td, plan: { ...td.plan, heights, ramps } };
}

function readPuddles(td: Td, text: string): Td {
  const { one, more } = reader(text);
  const puddles: Puddle[] = [];
  while (more(3)) {
    const [shape, col, row] = [one(), one(), one()];
    if (PUDDLE_SHAPES[shape]) puddles.push({ shape, cell: [col, row] });
  }
  return { ...td, puddles };
}

function readCrate(td: Td, text: string, now: number): Td {
  const { one } = reader(text);
  const [state, col, row] = [one(), one(), one()];
  if (!state) return { ...td, crate: null };
  const falling = state === 1;
  const before = td.crate;
  const same = before && before.cell[0] === col && before.cell[1] === row && (before.falling || !falling);
  return { ...td, crate: { falling, cell: [col, row], since: same ? before.since : now } };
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
  if (line === TD_LINES.match) return readMatch(before, text, now);
  if (line === TD_LINES.turrets) return readTurrets(before, text);
  if (line === TD_LINES.me) return readMe(before, text, now);
  if (line === TD_LINES.plan) return readPlan(before, text);
  if (line === TD_LINES.puddles) return readPuddles(before, text);
  if (line === TD_LINES.levels) return readLevels(before, text);
  if (line === TD_LINES.crate) return readCrate(before, text, now);
  return readCreatures(before, text, now);
}
