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
import { type Place, SQUARE, type Td, type TdTurret } from "./feed";

/** How far from the eye a turret can be built (REACH), and the step of a look along the way there. */
const REACH = 260;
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

/** The square looked at: a turret's where the look meets one, else the floor's; null for a wall or past the map. */
export function lookedAt(td: Td, view: Eye): Cell | null {
  const [yaw, pitch] = [(view.yaw * Math.PI) / 180, (view.pitch * Math.PI) / 180];
  const way = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch)] as const;
  let last: Cell | null = null;
  for (let far = STEP; far <= REACH; far += STEP) {
    const [x, y, z] = [view.x + way[0] * far, view.y + way[1] * far, view.z + way[2] * far];
    const cell = squareUnder(td, { x, y });
    if (!cell || squareKind(td, cell) === SQUARE.wall) return null;
    const turret = turretOn(td, cell);
    if (z <= 0 || (turret && z < baseOf(turret.level) + GUN)) return cell;
    last = cell;
  }
  return last;
}

/** Why a turret can't be built on a square, in the server's words; null when it can. Who stands there only it knows. */
export function whyNot(td: Td, cell: Cell | null): string | null {
  if (!cell || squareKind(td, cell) !== SQUARE.open) return "Nothing can be built there";
  if (isWet(td, cell)) return "Nothing can be built in a puddle";
  if (turretOn(td, cell)) return "Something stands there already";
  return td.turrets.length >= MATCH.maxTurrets ? `${MATCH.maxTurrets} turrets is the most there can be` : null;
}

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

/** Points on the ground as the part of their shape that is ahead of the eye: what is behind it has no place on the screen. */
export function aheadOf(view: Eye, ground: readonly Place[], height: number): Place[] {
  const [yaw, pitch] = [(view.yaw * Math.PI) / 180, (view.pitch * Math.PI) / 180];
  const way = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch)] as const;
  const far = ({ x, y }: Place) => (x - view.x) * way[0] + (y - view.y) * way[1] + (height - view.z) * way[2] - NEAREST;
  return ground.flatMap((point, i) => {
    const next = ground[(i + 1) % ground.length]!;
    const [a, b] = [far(point), far(next)];
    const kept = a >= 0 ? [point] : [];
    if (a >= 0 === b >= 0) return kept;
    const t = a / (a - b);
    return [...kept, { x: point.x + (next.x - point.x) * t, y: point.y + (next.y - point.y) * t }];
  });
}
