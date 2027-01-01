// A road laid along the middle of the streets: straight pieces between the corners, and a curve at each. Its texture runs
// with it, so that what is one road in the texture is one road on the ground.
import { CELL, type Cell, corner } from "@nostalgia/protocol/towerDefence";
import type { Drawing } from "./drawing.ts";
import type { Point, Solid } from "./mapFile.ts";
import { type Frame, frame, type Paint, place, solid } from "./solids.ts";

export type Path = {
  /** Where it starts, turns and ends, in squares: each point straight along the plan from the one before. */
  route: readonly Cell[];
  /** How many squares wide the streets are that it goes through. */
  street: number;
  /** A square texture of a road that goes from its top to its bottom. */
  road: { t: string; size: number; scale: number };
};

/** How many pieces a curve has: even, so that one seam meets the street's corner. */
const BENDS = 6;
const LOW = -16;

/** A piece with this outline, seen from above. */
const flat = (f: Frame, outline: readonly (readonly [a: number, o: number])[], paint: Paint): Solid =>
  solid(
    f,
    outline.flatMap(([a, o]): Point[] => [
      [a, o, LOW],
      [a, o, 0],
    ]),
    paint,
  );

/** The texture of a piece's top, going along the frame's `out`, with the road's middle on the frame's own. */
function along(piece: Solid, f: Frame, { t, size, scale }: Path["road"], gone: number): Solid {
  const [u, v]: [Point, Point] = [
    [f.along[0], f.along[1], 0],
    [f.out[0], f.out[1], 0],
  ];
  const at = (axis: Point) => (f.at[0] * axis[0] + f.at[1] * axis[1]) / scale;
  return piece.map((side) =>
    side.points.every((point) => Math.abs(point[2]) < 0.01)
      ? { ...side, texture: t, u, v, scale: [scale, scale], shift: [size / 2 - at(u), ((gone / scale) % size) - at(v)] }
      : side,
  );
}

/** The road and the ground beside it, as wide as the street, and which squares they take. */
export function pathway(
  { plan }: Drawing,
  { route, street, road }: Path,
  beside: Paint,
): { solids: Solid[]; covers: (cell: Cell) => boolean } {
  const [west, north] = corner(plan);
  const [half, wide] = [(street * CELL) / 2, (road.size * road.scale) / 2];
  const points = route.map(([col, row]): Point => [west + col * CELL, north - row * CELL, 0]);
  const yaws = points.slice(1).map((to, i) => {
    const [dx, dy] = [to[0] - points[i]![0], to[1] - points[i]![1]];
    if (dx && dy) throw new Error(`the path doesn't go straight to ${route[i + 1]!.join(" ")}`);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  });
  const solids: Solid[] = [];
  let gone = 0;
  for (const [i, yaw] of yaws.entries()) {
    const [from, to] = [points[i]!, points[i + 1]!];
    const last = i === yaws.length - 1;
    // A corner's square belongs to the curve there.
    const [start, end] = [i ? half : 0, Math.hypot(to[0] - from[0], to[1] - from[1]) - (last ? 0 : half)];
    const f = frame(from, yaw);
    const strip = (a0: number, a1: number, paint: Paint) =>
      flat(
        f,
        [
          [a0, start],
          [a1, start],
          [a1, end],
          [a0, end],
        ],
        paint,
      );
    if (end > start) {
      solids.push(strip(-half, -wide, beside), strip(wide, half, beside));
      solids.push(along(strip(-wide, wide, road.t), f, road, gone - start));
      gone += end - start;
    }
    if (last) break;
    const turn = ((yaws[i + 1]! - yaw + 540) % 360) - 180;
    if (Math.abs(Math.abs(turn) - 90) > 0.01) throw new Error(`the path turns back at ${route[i + 1]!.join(" ")}`);
    const left = Math.sign(turn);
    // Around the street's inner corner. `frame` has its `along` to the left of `out`.
    const pivot = place(frame(to, yaw), [left * half, -half, 0]);
    const middle = frame(pivot, 0);
    // A place by how far from the pivot it is and how much of the turn is done; the frame's `along` is north here.
    const around = (radius: number, part: number): [number, number] => {
      const angle = ((yaw - left * 90 + (turn * part) / BENDS) * Math.PI) / 180;
      return [Math.sin(angle) * radius, Math.cos(angle) * radius];
    };
    const seams = Array.from({ length: BENDS + 1 }, (_, part) => part);
    solids.push(flat(middle, [[0, 0], ...seams.map((part) => around(half - wide, part))], beside));
    for (let part = 0; part < BENDS; part++) {
      const [inner, outer] = [half - wide, half + wide];
      const edge = (at: number) => (2 * half) / Math.cos((Math.min(at, BENDS - at) / BENDS) * (Math.PI / 2));
      const mid = place(middle, [...around(half, part + 0.5), 0] as Point);
      const f = frame(mid, yaw + (turn * (part + 0.5)) / BENDS);
      const long = half * (Math.PI / 2 / BENDS);
      const four = (r0: readonly [number, number], r1: readonly [number, number]) => [
        around(r0[0], part),
        around(r0[1], part + 1),
        around(r1[1], part + 1),
        around(r1[0], part),
      ];
      solids.push(
        along(flat(middle, four([inner, inner], [outer, outer]), road.t), f, road, gone + long / 2),
        flat(middle, four([outer, outer], [edge(part), edge(part + 1)]), beside),
      );
      gone += long;
    }
  }
  const covers = ([col, row]: Cell) =>
    route.slice(1).some(([c1, r1], i) => {
      const [c0, r0] = route[i]!;
      const reach = (a: number, b: number, at: number, open: boolean) => {
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        // Across the way it is the street's width; along it, also the corners' other halves.
        const [before, after] = open
          ? [a < b ? i > 0 : i < route.length - 2, a < b ? i < route.length - 2 : i > 0]
          : [true, true];
        return at >= low - (before ? street / 2 : 0) && at < high + (after ? street / 2 : 0);
      };
      return reach(c0, c1, col, r0 === r1) && reach(r0, r1, row, c0 === c1);
    });
  return { solids, covers };
}
