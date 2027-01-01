// The ground's height: a map can go up and down. Each square of the plan has a level, drawn in a second text beside the
// plan's, and between two levels lies a ramp (mark "/"), which rises evenly. The server's plugin has the same rules
// (ground_at in nostalgia_td.sma), and the web page gets each square's level from it.
import { CELL, type Cell, corner, isFloor, isRamp, markAt, type Plan } from "./plan.ts";

/** How much one level is. */
export const GROUND_STEP = 16;
const LEVELS = "0123456789abcdefghijklmnopqrstuvwxyz";

/** How high a square's middle is, of a wall's too: what stands there is measured from it. */
export const heightOf = ({ levels }: Plan, [col, row]: Cell): number =>
  Math.max(0, LEVELS.indexOf(levels?.[row]?.[col] ?? "0")) * GROUND_STEP;

/** How much a ramp's square rises from its middle to the next one's, to the east and to the south. */
export function riseOf(plan: Plan, [col, row]: Cell): readonly [east: number, south: number] {
  if (!isRamp(plan, [col, row])) return [0, 0];
  const here = heightOf(plan, [col, row]);
  // A ramp's first and last square have half a step to the level ground beside them, and a whole one to the next.
  const along = (dx: number, dy: number) => {
    const steps = [-1, 1].map((way) => {
      const next: Cell = [col + dx * way, row + dy * way];
      return isFloor(plan, next) ? (heightOf(plan, next) - here) * way : 0;
    }) as [number, number];
    return Math.abs(steps[0]) > Math.abs(steps[1]) ? steps[0] : steps[1];
  };
  return [along(1, 0), along(0, 1)];
}

/** How high the ground is at a place. */
export function groundAt(plan: Plan, x: number, y: number): number {
  const [west, north] = corner(plan);
  const [across, down] = [(x - west) / CELL, (north - y) / CELL];
  const cell: Cell = [Math.floor(across), Math.floor(down)];
  const [east, south] = riseOf(plan, cell);
  return heightOf(plan, cell) + (across - cell[0] - 0.5) * east + (down - cell[1] - 0.5) * south;
}

/** What is wrong with a plan's levels, in words: every step between two squares of floor has to be a ramp's. */
export function levelFault(plan: Plan): string | undefined {
  const { levels, cols, rows } = plan;
  if (!levels) return plan.lines.some((line) => line.includes("/")) ? "ramps, but no levels" : undefined;
  if (
    levels.length !== rows ||
    levels.some((line) => line.length !== cols || [...line].some((l) => !LEVELS.includes(l)))
  )
    return "levels that don't fit the plan";
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      for (const next of [
        [col + 1, row],
        [col, row + 1],
      ] as const) {
        if (!isFloor(plan, [col, row]) || !isFloor(plan, next)) continue;
        const step = Math.abs(heightOf(plan, next) - heightOf(plan, [col, row]));
        if (step && markAt(plan, [col, row]) !== "/" && markAt(plan, next) !== "/")
          return `a step of ${step} at ${col},${row} with no ramp`;
        if (step > CELL / 2) return `a ramp too steep to walk at ${col},${row}`;
      }
  return undefined;
}
