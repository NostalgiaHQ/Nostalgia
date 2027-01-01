// A map as it is drawn in plans/: the floor plan the game uses, with its walls told apart by what stands there.
//   1-9  a building, the number telling its height     ^  a cliff     ,  a yard: seen, but closed to players
//   ~    water, closed too                             H  the niche the crystal stands in
// A map that goes up and down has its levels beside it, in <map>.levels.txt: a building's is the ground it is measured from.
// Everything else is the plan's own (packages/protocol/src/towerDefence/plan.ts).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CELL, type Cell, heightOf, levelFault, parsePlan, type Plan } from "@nostalgia/protocol/towerDefence";

export type Drawing = { plan: Plan; lines: readonly string[] };
const SCENERY = /[1-9^,~H]/g;

export function parseDrawing(name: string, text: string, levels?: string): Drawing {
  const lines = text.split("\n").filter((line) => line.length > 0);
  const plan = parsePlan(name, lines.map((line) => line.replace(SCENERY, "#")).join("\n"), levels);
  const fault = levelFault(plan);
  if (fault) throw new Error(`${name}: ${fault}`);
  return { plan, lines };
}
export function readDrawing(name: string): Drawing {
  const file = (kind: string) => join(import.meta.dirname, "..", "plans", `${name}${kind}.txt`);
  const levels = existsSync(file(".levels")) ? readFileSync(file(".levels"), "utf8") : undefined;
  return parseDrawing(name, readFileSync(file(""), "utf8"), levels);
}

export const drawnAt = ({ lines }: Drawing, [col, row]: Cell): string => lines[row]?.[col] ?? " ";
/** How tall a building is, by its number. */
export const tallOf = (mark: string): number => (Number(mark) + 1) * CELL;
/** How high its roof is over the map's lowest ground. */
export const roofOf = (drawing: Drawing, cell: Cell): number =>
  heightOf(drawing.plan, cell) + tallOf(drawnAt(drawing, cell));

/** A wall's stretch between two corners: where it starts, seen from in front of it, which way it faces and how long it is. */
export type Stretch = {
  start: readonly [x: number, y: number];
  yaw: number;
  length: number;
  mark: string;
  cells: Cell[];
  /** How high the ground in front of it is, and how tall the wall is from there. */
  foot: number;
  tall: number;
};

/** A closed yard: its squares, its sides towards the way with the longest first, and how deep it is behind that one. */
export type Yard = { cells: Cell[]; sides: Stretch[]; deep: number };

/** Every yard once, however many of its sides players see. */
export function yardsOf(drawing: Drawing): Yard[] {
  const key = ([col, row]: Cell) => `${col} ${row}`;
  const yards: Yard[] = [];
  const known = new Map<string, Yard>();
  for (let row = 0; row < drawing.plan.rows; row++)
    for (let col = 0; col < drawing.plan.cols; col++) {
      if (drawnAt(drawing, [col, row]) !== "," || known.has(key([col, row]))) continue;
      const yard: Yard = { cells: [], sides: [], deep: 0 };
      const next: Cell[] = [[col, row]];
      for (let cell = next.pop(); cell; cell = next.pop()) {
        if (drawnAt(drawing, cell) !== "," || known.has(key(cell))) continue;
        known.set(key(cell), yard);
        yard.cells.push(cell);
        const [c, r] = cell;
        next.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
      }
      yards.push(yard);
    }
  for (const side of stretches(drawing, /,/, /[.P-]/)) known.get(key(side.cells[0]!))?.sides.push(side);
  for (const yard of yards) {
    yard.sides.sort((a, b) => b.length - a.length);
    const [front] = yard.sides;
    if (front) yard.deep = yard.cells.length / front.cells.length;
  }
  return yards;
}

/** Where a yard reaches the plan's edge: the sides of the houses that have to close it there, facing in. */
export function yardBacks(drawing: Drawing, mark: string): Stretch[] {
  const { cols, rows, name } = drawing.plan;
  // The same drawing with a row of houses around it, whose sides towards the yards are the ones missing.
  const around = mark.repeat(cols + 2);
  const lines = [around, ...drawing.lines.map((line) => `${mark}${line.padEnd(cols, mark)}${mark}`), around];
  // Each edge keeps the level of the squares beside it.
  const wide = drawing.plan.levels?.map((line) => `${line[0]}${line}${line.at(-1)}`);
  const levels = wide && { levels: [wide[0]!, ...wide, wide.at(-1)!] };
  const wider = { plan: { ...drawing.plan, name, cols: cols + 2, rows: rows + 2, ...levels }, lines };
  const outside = ([col, row]: Cell) => col === 0 || row === 0 || col === cols + 1 || row === rows + 1;
  return stretches(wider, /[1-9]/, /,/)
    .filter(({ cells }) => cells.every(outside))
    .map((side) => ({ ...side, cells: side.cells.map(([col, row]): Cell => [col - 1, row - 1]) }));
}

/** Every side of a `solid` square that faces an `open` one, joined while the mark stays the same. */
export function stretches(drawing: Drawing, solid: RegExp, open: RegExp): Stretch[] {
  const { cols, rows } = drawing.plan;
  const [west, north] = [(-cols * CELL) / 2, (rows * CELL) / 2];
  const at = (col: number, row: number) => drawnAt(drawing, [col, row]);
  const found: Stretch[] = [];
  const faces = [
    { yaw: 270, dx: 0, dy: 1, step: [1, 0], corner: [0, 1] },
    { yaw: 90, dx: 0, dy: -1, step: [-1, 0], corner: [1, 0] },
    { yaw: 0, dx: 1, dy: 0, step: [0, -1], corner: [1, 1] },
    { yaw: 180, dx: -1, dy: 0, step: [0, 1], corner: [0, 0] },
  ] as const;
  for (const { yaw, dx, dy, step, corner } of faces) {
    const faced = (col: number, row: number) => solid.test(at(col, row)) && open.test(at(col + dx, row + dy));
    const footOf = (col: number, row: number) => heightOf(drawing.plan, [col + dx, row + dy]);
    /** What a stretch keeps from end to end: the kind of wall, the ground before it and its own level. */
    const kindOf = (col: number, row: number) =>
      `${at(col, row)} ${footOf(col, row)} ${heightOf(drawing.plan, [col, row])}`;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const mark = at(col, row);
        const before = [col - step[0], row - step[1]] as const;
        const kind = kindOf(col, row);
        if (!faced(col, row) || (faced(...before) && kindOf(...before) === kind)) continue;
        const cells: Cell[] = [];
        for (let c = col, r = row; faced(c, r) && kindOf(c, r) === kind; c += step[0], r += step[1]) cells.push([c, r]);
        found.push({
          start: [west + (col + corner[0]) * CELL, north - (row + corner[1]) * CELL],
          yaw,
          length: cells.length * CELL,
          mark,
          cells,
          foot: footOf(col, row),
          tall: /[1-9]/.test(mark) ? roofOf(drawing, [col, row]) - footOf(col, row) : 0,
        });
      }
  }
  return found;
}
