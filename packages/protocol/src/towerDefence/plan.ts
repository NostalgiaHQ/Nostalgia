// A Tower Defence map's floor plan, drawn in text: one character for each 64-unit square, north at the top.
//   #  rock or wall        .  floor turrets may stand on     -  floor that stays clear
//   S  creatures come in   E  what the players defend        P  players start here (turrets may stand here too)
//   w  a wall with an opening above head height, which players climb through and creatures can't use
//   /  a ramp between two levels: floor that stays clear (levels.ts)

/** A square's side. A turret fills one; a player is half as wide. */
export const CELL = 64;

/**
 * How many squares wide the creatures' way is, everywhere: room for a line of turrets with a gap in it, and for a fight.
 * The owner's word after playing the first map, 2027-01-01: neither too narrow nor too wide.
 */
export const WAY = { narrowest: 8, widest: 9 } as const;

const MARKS = "#.-SEPw/";

export type Cell = readonly [col: number, row: number];
export type Plan = {
  name: string;
  cols: number;
  rows: number;
  /** Each row's characters, north first. */
  lines: readonly string[];
  /** Each square's level, drawn the same way; none where all of the map is as high (levels.ts). */
  levels?: readonly string[];
};

const linesOf = (text: string): string[] => text.split("\n").filter((line) => line.length > 0);

export function parsePlan(name: string, text: string, levels?: string): Plan {
  const lines = linesOf(text);
  const cols = lines[0]?.length ?? 0;
  lines.forEach((line, row) => {
    if (line.length !== cols) throw new Error(`${name}: row ${row} has ${line.length} squares, not ${cols}`);
    for (const mark of line)
      if (!MARKS.includes(mark)) throw new Error(`${name}: unknown mark "${mark}" in row ${row}`);
  });
  const plan: Plan = { name, cols, rows: lines.length, lines, ...(levels ? { levels: linesOf(levels) } : {}) };
  for (const mark of "SEP") if (!cellsOf(plan, mark).length) throw new Error(`${name}: no ${mark} on the plan`);
  for (let col = 0; col < cols; col++)
    for (let row = 0; row < plan.rows; row++)
      if (col * row === 0 || col === cols - 1 || row === plan.rows - 1)
        if (isFloor(plan, [col, row])) throw new Error(`${name}: the floor at ${col},${row} has no wall around it`);
  return plan;
}

export const markAt = ({ lines }: Plan, [col, row]: Cell): string => lines[row]?.[col] ?? "#";
/** Where creatures and players walk. */
export const isFloor = (plan: Plan, cell: Cell): boolean => !"#w".includes(markAt(plan, cell));
export const isRamp = (plan: Plan, cell: Cell): boolean => markAt(plan, cell) === "/";
/** Where a turret may stand. */
export const isBuildable = (plan: Plan, cell: Cell): boolean => ".P".includes(markAt(plan, cell));

export function cellsOf(plan: Plan, mark: string): Cell[] {
  const found: Cell[] = [];
  plan.lines.forEach((line, row) => {
    for (let col = 0; col < line.length; col++) if (line[col] === mark) found.push([col, row]);
  });
  return found;
}

/** The map's north-west corner: the plan is centred on the map's origin. */
export const corner = ({ cols, rows }: Plan): readonly [x: number, y: number] => [
  (-cols * CELL) / 2,
  (rows * CELL) / 2,
];

/** The middle of a square, in the map's units. */
export function centreOf(plan: Plan, [col, row]: Cell): readonly [x: number, y: number] {
  const [x, y] = corner(plan);
  return [x + (col + 0.5) * CELL, y - (row + 0.5) * CELL];
}

/** For each square, the side of the largest open block of squares it is part of: how wide the way is there. */
export function widths(plan: Plan): number[] {
  const { cols, rows } = plan;
  const blocks = Array.from({ length: cols * rows }, () => 0);
  const wide = Array.from({ length: cols * rows }, () => 0);
  for (let row = 1; row < rows; row++)
    for (let col = 1; col < cols; col++) {
      const at = row * cols + col;
      // The largest block that ends at this square.
      if (isFloor(plan, [col, row]))
        blocks[at] = 1 + Math.min(blocks[at - 1] ?? 0, blocks[at - cols] ?? 0, blocks[at - cols - 1] ?? 0);
      const size = blocks[at] ?? 0;
      for (let r = row - size + 1; r <= row; r++)
        for (let c = col - size + 1; c <= col; c++) wide[r * cols + c] = Math.max(wide[r * cols + c] ?? 0, size);
    }
  return wide;
}

/** Squares `test` takes, as few rectangles as a greedy sweep finds: runs along a row, then as many rows down as match. */
export function rectangles(
  plan: Plan,
  test: (cell: Cell) => boolean,
): { col: number; row: number; cols: number; rows: number }[] {
  const taken = new Set<number>();
  const free = (col: number, row: number) =>
    col < plan.cols && row < plan.rows && !taken.has(row * plan.cols + col) && test([col, row]);
  const found = [];
  for (let row = 0; row < plan.rows; row++)
    for (let col = 0; col < plan.cols; col++) {
      if (!free(col, row)) continue;
      let cols = 1;
      while (free(col + cols, row)) cols++;
      let rows = 1;
      while (Array.from({ length: cols }, (_, i) => free(col + i, row + rows)).every(Boolean)) rows++;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) taken.add((row + r) * plan.cols + col + c);
      found.push({ col, row, cols, rows });
    }
  return found;
}
