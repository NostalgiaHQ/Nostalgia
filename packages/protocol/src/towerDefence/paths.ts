// The way creatures take. Every square knows how far it is from the exit, so a creature only ever steps to a neighbour that
// is nearer. A turret in the way counts as a very long detour: while any gap is wide enough, creatures go round, and once
// the players have walled the tunnel off, they come at the fewest turrets that are in the way.
import { type Cell, cellsOf, isFloor, type Plan } from "./plan.ts";

export const STEP = 10;
export const DIAGONAL = 14;
/** Breaking through a turret: longer than any way round. */
export const BREAK = 20_000;
/** Leaping over a low one. */
export const LEAP = 5;
export const NO_WAY = 1_000_000_000;

/** What stands on a square. */
export const NOTHING = 0;
export const LOW = 1;
export const HIGH = 2;
export type Standing = typeof NOTHING | typeof LOW | typeof HIGH;

/** One that flies passes over everything that stands, high or low. */
export type Walker = { size: 1 | 2; leaps: boolean; flies?: boolean };
/** For each square, how far a walker standing there is from the exit. A big one stands on a square and those east and south of it. */
export type Field = Int32Array;

const AROUND: readonly (readonly [dx: number, dy: number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

/** What a walker adds to step onto a square: NO_WAY into a wall. */
export function toll(
  plan: Plan,
  standing: ArrayLike<number>,
  { size, leaps, flies }: Walker,
  [col, row]: Cell,
): number {
  let most = 0;
  for (let r = row; r < row + size; r++)
    for (let c = col; c < col + size; c++) {
      if (!isFloor(plan, [c, r])) return NO_WAY;
      const on = standing[r * plan.cols + c] ?? NOTHING;
      if (on !== NOTHING && !flies) most = Math.max(most, leaps && on === LOW ? LEAP : BREAK);
    }
  return most;
}

/** Each square's distance from the exit for a walker, given what stands on every square. */
export function fieldOf(plan: Plan, standing: ArrayLike<number>, walker: Walker): Field {
  const { cols, rows } = plan;
  const field = new Int32Array(cols * rows).fill(NO_WAY);
  const tolls = new Int32Array(cols * rows);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) tolls[row * cols + col] = toll(plan, standing, walker, [col, row]);
  // Squares are looked at again when a shorter way to them turns up. The plugin does the same.
  const queue: number[] = [];
  // A big one is home as soon as any part of it is.
  for (const [col, row] of cellsOf(plan, "E"))
    for (let r = row - walker.size + 1; r <= row; r++)
      for (let c = col - walker.size + 1; c <= col; c++) {
        const at = r * cols + c;
        if (tolls[at] === NO_WAY || field[at] === 0) continue;
        field[at] = 0;
        queue.push(at);
      }
  for (let next = 0; next < queue.length; next++) {
    const at = queue[next]!;
    const far = field[at]! + tolls[at]!;
    for (const [dx, dy] of AROUND) {
      const from = at + dx + dy * cols;
      const cost = tolls[from] ?? NO_WAY;
      if (cost === NO_WAY) continue;
      // A corner is only cut where both squares beside it are clear.
      if (dx && dy && (tolls[at + dx] !== 0 || tolls[at + dy * cols] !== 0 || cost || tolls[at])) continue;
      const total = far + (dx && dy ? DIAGONAL : STEP);
      if (total >= field[from]!) continue;
      field[from] = total;
      queue.push(from);
    }
  }
  return field;
}

/** The neighbour a walker steps to next: itself at the exit, or where there is no way. */
export function nextStep(plan: Plan, standing: ArrayLike<number>, walker: Walker, field: Field, at: number): number {
  const { cols } = plan;
  if (!field[at] || field[at] === NO_WAY) return at;
  const clear = (i: number) => toll(plan, standing, walker, [i % cols, Math.floor(i / cols)]);
  const here = clear(at);
  let best = at;
  let least = NO_WAY;
  for (const [dx, dy] of AROUND) {
    const to = at + dx + dy * cols;
    const far = field[to] ?? NO_WAY;
    if (far === NO_WAY) continue;
    const cost = clear(to);
    if (dx && dy && (clear(at + dx) !== 0 || clear(at + dy * cols) !== 0 || cost || here)) continue;
    const total = far + cost + (dx && dy ? DIAGONAL : STEP);
    if (total < least) {
      least = total;
      best = to;
    }
  }
  return best;
}

/** The squares a walker passes from `start` to the exit, and whether turrets stand in its way. */
export function route(
  plan: Plan,
  standing: ArrayLike<number>,
  walker: Walker,
  field: Field,
  start: number,
): { squares: number[]; walled: boolean } {
  const squares = [start];
  for (let at = start; squares.length < plan.cols * plan.rows;) {
    const next = nextStep(plan, standing, walker, field, at);
    if (next === at) break;
    squares.push((at = next));
  }
  return { squares, walled: (field[start] ?? NO_WAY) >= BREAK };
}
