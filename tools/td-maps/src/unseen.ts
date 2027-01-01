// What no player can see costs nothing: the sides turned away from every place where a player's eyes can be, and the thin
// edges of cloths and boards, become NULL, which the compiler leaves out.
import { CELL, corner, heightOf, isFloor, type Plan } from "@nostalgia/protocol/towerDefence";
import type { Point, Side, Solid } from "./mapFile.ts";

/** The highest eyes: jumping on a rampart. */
export const HIGHEST_EYES = 290;
/** An edge no thicker than this isn't missed. */
const THIN = 2.1;
const KEPT = /^(SKY|CLIP|NULL|HINT|SKIP)$/i;

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The corners of the space players' eyes are in, as few as tell which side of a plane any of it is on. */
export function eyesOf(plan: Plan): Point[] {
  const [left, top] = corner(plan);
  const eyes: Point[] = [];
  for (let row = 0; row <= plan.rows; row++)
    for (let col = 0; col <= plan.cols; col++) {
      // Only the floor's outer corners can be the furthest in any direction, and where it goes up and down its edges too.
      const around = [0, 1, 2, 3].map((i) => [col - (i & 1), row - (i >> 1)] as const);
      const floor = around.filter((cell) => isFloor(plan, cell));
      if (!floor.length || (plan.levels ? floor.length === 4 : floor.length !== 1)) continue;
      const heights = floor.map((cell) => heightOf(plan, cell));
      for (const z of [Math.min(...heights), Math.max(...heights) + HIGHEST_EYES])
        eyes.push([left + col * CELL, top - row * CELL, z]);
    }
  return eyes;
}

/** The plane of a side, facing out of its solid. */
function planeOf({ points: [a, b, c] }: Side): { normal: Point; far: number } {
  const across = cross(minus(c!, a!), minus(b!, a!));
  const size = Math.hypot(...across);
  const normal: Point = [across[0] / size, across[1] / size, across[2] / size];
  return { normal, far: dot(normal, a!) };
}

/** The solid with every side no one can see left out. */
export function withoutUnseen(solid: Solid, eyes: readonly Point[]): Solid {
  const planes = solid.map(planeOf);
  return solid.map((side, i) => {
    if (KEPT.test(side.texture)) return side;
    const { normal, far } = planes[i]!;
    // Two sides facing away from each other, as close as the leaf of a book, have only edges between them.
    const edge = planes.some(
      (one, a) =>
        a !== i &&
        Math.abs(dot(one.normal, normal)) < 0.2 &&
        planes.some(
          (other, b) => b > a && b !== i && dot(one.normal, other.normal) < -0.999 && one.far + other.far < THIN,
        ),
    );
    const seen = !edge && eyes.some((eye) => dot(normal, eye) > far + 0.1);
    return seen ? side : { ...side, texture: "NULL" };
  });
}
