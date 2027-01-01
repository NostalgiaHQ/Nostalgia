// Keeps the scenery's things apart: each takes its room, and nothing else may reach into it.
import type { Point, Solid } from "./mapFile.ts";

/** An upright box around something. */
export type Room = { low: Point; high: Point };
/** Things may touch, and lean into each other by less than anyone sees. */
const TOUCH = 0.6;

export function roomOf(solid: Solid): Room {
  const points = solid.flatMap((side) => side.corners);
  const reach = (most: (...values: number[]) => number): Point => [
    most(...points.map((point) => point[0])),
    most(...points.map((point) => point[1])),
    most(...points.map((point) => point[2])),
  ];
  return { low: reach(Math.min), high: reach(Math.max) };
}

export const overlap = (a: Room, b: Room): boolean =>
  a.low.every((low, axis) => low < b.high[axis]! - TOUCH && b.low[axis]! < a.high[axis]! - TOUCH);

export type Thing = { name: string; rooms: readonly Room[] };

/** The first of `things` that is where these rooms are. */
export const inTheWay = (rooms: readonly Room[], things: readonly Thing[]): string | undefined =>
  things.find((thing) => thing.rooms.some((taken) => rooms.some((room) => overlap(room, taken))))?.name;
