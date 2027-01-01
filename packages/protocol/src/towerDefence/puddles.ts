// Puddles: a few at random on the way each match, where nothing can be built. Creatures and players walk through them, so
// they close no way; they only take away places. The server's plugin chooses them by the same rules (puddles_fall).
import { CELL, type Cell, corner, markAt, type Plan } from "./plan.ts";

export const PUDDLES = {
  /** How many a match has unless the server says otherwise, and the most it can say. */
  usual: 4,
  most: 8,
  /** Squares from one puddle to the next, and from a start, the portal, the crystal or a way through a wall. */
  apart: 5,
  clear: 2,
} as const;

/** How many squares each kind takes, east and south of its first. */
export const PUDDLE_SHAPES = [
  [2, 2],
  [2, 1],
  [1, 2],
] as const satisfies readonly Cell[];

export type Puddle = { shape: number; cell: Cell };

/** The squares a puddle takes. */
export const puddleCells = ({ shape, cell: [col, row] }: Puddle): Cell[] => {
  const [cols, rows] = PUDDLE_SHAPES[shape]!;
  return Array.from({ length: cols * rows }, (_, i) => [col + (i % cols), row + Math.floor(i / cols)]);
};

/** The middle of a puddle, in the map's units. */
export function puddleMiddle(plan: Plan, { shape, cell: [col, row] }: Puddle): readonly [x: number, y: number] {
  const [x, y] = corner(plan);
  const [cols, rows] = PUDDLE_SHAPES[shape]!;
  return [x + (col + cols / 2) * CELL, y - (row + rows / 2) * CELL];
}

/** Whether a puddle can be here: on ground for turrets, and far enough from everything that matters. */
function fits(plan: Plan, puddle: Puddle, others: readonly Puddle[]): boolean {
  const [[cols, rows], [col, row]] = [PUDDLE_SHAPES[puddle.shape]!, puddle.cell];
  for (let r = row - PUDDLES.clear; r < row + rows + PUDDLES.clear; r++)
    for (let c = col - PUDDLES.clear; c < col + cols + PUDDLES.clear; c++) {
      const inside = r >= row && r < row + rows && c >= col && c < col + cols;
      const mark = markAt(plan, [c, r]);
      if (inside ? mark !== "." : "SEPw".includes(mark)) return false;
    }
  return others.every((other) => {
    const [[wide, tall], [c, r]] = [PUDDLE_SHAPES[other.shape]!, other.cell];
    const gap = Math.max(c - (col + cols), col - (c + wide), r - (row + rows), row - (r + tall));
    return gap >= PUDDLES.apart;
  });
}

/** Up to `count` puddles: each of any kind, in any place that still fits. */
export function puddlesOf(plan: Plan, count: number, random: () => number): Puddle[] {
  const puddles: Puddle[] = [];
  // They take room from turrets on the way, where such a map has none.
  if (plan.places) return puddles;
  const open = Array.from({ length: plan.cols * plan.rows }, (_, i): Cell => [
    i % plan.cols,
    Math.floor(i / plan.cols),
  ]);
  for (let i = 0; i < Math.min(count, PUDDLES.most); i++) {
    const shape = Math.floor(random() * PUDDLE_SHAPES.length);
    const places = open.filter((cell) => fits(plan, { shape, cell }, puddles));
    const cell = places[Math.floor(random() * places.length)];
    if (cell) puddles.push({ shape, cell });
  }
  return puddles;
}
