// Building in Tower Defence, as the page works it out ahead of the server: the square a player looks at, whether a turret
// can stand there, and the ground it would reach. The server decides with the same rules (nostalgia_td.sma: looked_at,
// why_not, clear_line). Pure, so it is unit tested.
import {
  CELL,
  type Cell,
  MATCH,
  puddleCells,
  TURRETS,
  turretCost,
  type TurretKind,
  turretRange,
  UPGRADES,
} from "@nostalgia/protocol/towerDefence";
import type { Eye } from "../engine/view";
import { isFloorKind, type Place, SQUARE, type Td, type TdTurret } from "./feed";

/** How far from the eye a turret can be built (REACH), and the step of a look along the way there. */
const REACH = 260;
/** The same for the places beside the way, which are further off with nothing but air before them (PLACE_REACH). */
const PLACE_REACH = 420;
const STEP = 4;
/** What is nearer to the eye than this isn't drawn. */
const NEAREST = 8;
/** What a turret stands on at levels 1, 2 and from the rampart up (BASE_TALL), and its gun on top of that. */
const BASES = [32, 56, 96] as const;
const GUN = 30;

export const baseOf = (level: number): number => BASES[level >= UPGRADES.rampart ? 2 : level - 1] ?? BASES[0];

export function squareUnder(td: Td, { x, y }: Place): Cell | null {
  if (!td.plan) return null;
  const col = Math.floor((x - td.corner.x) / CELL);
  const row = Math.floor((td.corner.y - y) / CELL);
  return col < 0 || row < 0 || col >= td.plan.cols || row >= td.plan.rows ? null : [col, row];
}

export const squareKind = ({ plan }: Td, [col, row]: Cell): number =>
  plan && col >= 0 && col < plan.cols ? (plan.squares[row * plan.cols + col] ?? SQUARE.wall) : SQUARE.wall;

export const middleOf = (td: Td, [col, row]: Cell): Place => ({
  x: td.corner.x + (col + 0.5) * CELL,
  y: td.corner.y - (row + 0.5) * CELL,
});

export const turretOn = (td: Td, [col, row]: Cell): TdTurret | undefined =>
  td.turrets.find((turret) => turret.col === col && turret.row === row);

export const isWet = (td: Td, [col, row]: Cell): boolean =>
  td.puddles.some((puddle) => puddleCells(puddle).some(([c, r]) => c === col && r === row));

/** How high the ground is at a place: the server's ground_at, by the levels it sent. */
export function groundAt(td: Td, { x, y }: Place): number {
  const { plan, corner } = td;
  const cell = squareUnder(td, { x, y });
  if (!plan?.heights || !cell) return 0;
  const [col, row] = cell;
  const at = row * plan.cols + col;
  const here = plan.heights[at] ?? 0;
  if (!plan.ramps?.has(at)) return here;
  // A ramp's end has half a step to the level ground beside it, and a whole one to the next square.
  const rise = (step: number) => {
    const [before = 0, after = 0] = [-step, step].map((by) =>
      isFloorKind(plan.squares[at + by] ?? 0) ? ((plan.heights?.[at + by] ?? here) - here) * Math.sign(by) : 0,
    );
    return Math.abs(before) > Math.abs(after) ? before : after;
  };
  const [across, down] = [(x - corner.x) / CELL - col - 0.5, (corner.y - y) / CELL - row - 0.5];
  return here + across * rise(1) + down * rise(plan.cols);
}

/** The place a turret can stand in on this square or right beside it: around it there is nothing but air (place_near). */
function placeNear(td: Td, [col, row]: Cell): Cell | null {
  for (const [dx, dy] of NEAR) {
    const beside: Cell = [col + dx, row + dy];
    if (squareKind(td, beside) === SQUARE.place) return beside;
  }
  return null;
}
const NEAR = [
  [0, 0],
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

/**
 * The square looked at: a turret's where the look meets one, else the floor's; null for a wall or past the map. On a map with
 * places for turrets it is the last one the look passes over, as those are all there is to look for.
 */
export function lookedAt(td: Td, view: Eye): Cell | null {
  const [yaw, pitch] = [(view.yaw * Math.PI) / 180, (view.pitch * Math.PI) / 180];
  const way = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch)] as const;
  let last: Cell | null = null;
  let passed: Cell | null = null;
  const reach = td.plan?.squares.includes(SQUARE.place) ? PLACE_REACH : REACH;
  for (let far = STEP; far <= reach; far += STEP) {
    const [x, y, z] = [view.x + way[0] * far, view.y + way[1] * far, view.z + way[2] * far];
    const cell = squareUnder(td, { x, y });
    const kind = cell ? squareKind(td, cell) : SQUARE.wall;
    if (!cell || kind === SQUARE.wall) return passed;
    if (kind === SQUARE.place || kind === SQUARE.air) {
      const place = placeNear(td, cell);
      if (!place) continue;
      passed = place;
      const stands = turretOn(td, place);
      if (z <= groundAt(td, middleOf(td, place)) + (stands ? baseOf(stands.level) + GUN : 0)) return place;
      continue;
    }
    const turret = turretOn(td, cell);
    const ground = groundAt(td, { x, y });
    if (z <= ground || (turret && z < ground + baseOf(turret.level) + GUN)) return passed ?? cell;
    last = cell;
  }
  return passed ?? last;
}

/** Why a turret can't be built on a square, in the server's words; null when it can. Who stands there only it knows. */
export function whyNot(td: Td, cell: Cell | null): string | null {
  if (!cell || (squareKind(td, cell) !== SQUARE.open && squareKind(td, cell) !== SQUARE.place))
    return "Nothing can be built there";
  if (isWet(td, cell)) return "Nothing can be built in a puddle";
  if (turretOn(td, cell)) return "Something stands there already";
  if (td.crate && td.crate.cell[0] === cell[0] && td.crate.cell[1] === cell[1])
    return td.crate.falling ? "A crate is coming down there" : "Open the crate first";
  return td.turrets.length >= MATCH.maxTurrets ? `${MATCH.maxTurrets} turrets is the most there can be` : null;
}

/** How many turrets there can be: on a map with places for them, as many as those. */
export const mostTurrets = ({ plan }: Td): number =>
  plan?.squares.filter((square) => square === SQUARE.place).length || MATCH.maxTurrets;

/** What is missing for a price; 0 when there is enough. */
export const short = (money: number, cost: number): number => Math.max(0, cost - money);

/** What the next level costs; null at the highest. */
export const upgradeCost = ({ kind, level }: Pick<TdTurret, "kind" | "level">): number | null =>
  level < UPGRADES.levels ? turretCost(kind, level + 1) : null;

/** Damage a second, for a list that compares turrets. */
export const damageASecond = (kind: TurretKind): number => Math.round(TURRETS[kind].damage / TURRETS[kind].every);

const RAYS = 72;
/** The ground a turret on a square reaches, as its edge: shots stop at walls, and pass over other turrets. */
export function coverage(td: Td, cell: Cell, kind: TurretKind, level: number): Place[] {
  const from = middleOf(td, cell);
  const range = turretRange(kind, level);
  return Array.from({ length: RAYS }, (_, i) => {
    const angle = (i / RAYS) * Math.PI * 2;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    let far = CELL / 2;
    while (far < range) {
      const next = squareUnder(td, { x: from.x + dx * (far + 8), y: from.y + dy * (far + 8) });
      if (!next || squareKind(td, next) === SQUARE.wall) break;
      far += 8;
    }
    far = Math.min(far, range);
    return { x: from.x + dx * far, y: from.y + dy * far };
  });
}

/** A place on the ground with its height, `up` above it. */
export type Spot = Place & { z: number };
export const onGround = (td: Td, ground: readonly Place[], up: number): Spot[] =>
  ground.map((point) => ({ ...point, z: groundAt(td, point) + up }));

/** Points on the ground as the part of their shape that is ahead of the eye: what is behind it has no place on the screen. */
export function aheadOf(view: Eye, ground: readonly Spot[]): Spot[] {
  const [yaw, pitch] = [(view.yaw * Math.PI) / 180, (view.pitch * Math.PI) / 180];
  const way = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch)] as const;
  const far = ({ x, y, z }: Spot) => (x - view.x) * way[0] + (y - view.y) * way[1] + (z - view.z) * way[2] - NEAREST;
  return ground.flatMap((point, i) => {
    const next = ground[(i + 1) % ground.length]!;
    const [a, b] = [far(point), far(next)];
    const kept = a >= 0 ? [point] : [];
    if (a >= 0 === b >= 0) return kept;
    const t = a / (a - b);
    const between = (from: number, to: number) => from + (to - from) * t;
    return [...kept, { x: between(point.x, next.x), y: between(point.y, next.y), z: between(point.z, next.z) }];
  });
}
