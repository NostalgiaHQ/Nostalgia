// The map as the engine describes it (onMap), and the places on its picture and in its grid.
import * as z from "zod";
import type { ClassName, Side } from "./classes";
import { classNumber } from "./classes";
import { linesOf, plain } from "./text";

const Sides = z.object({ axis: z.string(), allies: z.string() });
const Times = z.array(z.number());

const MapText = z.object({
  name: z.string(),
  longName: z.string(),
  gameType: z.number(),
  /** Left, top, right, bottom of the picture in the game's units: top is north, the larger y. */
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(),
  layers: z.array(z.number()),
  pictures: z.array(z.string()),
  briefing: Sides.extend({ neutral: z.string() }),
  objectives: z.array(Sides),
  chargeTimes: z.object({ axis: Times, allies: Times }),
  weapons: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      bank: z.number(),
      slot: z.number(),
      other: z.number(),
      charge: z.boolean(),
    }),
  ),
});

/** The world's edges on the picture. */
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface GameMap {
  name: string;
  title: string;
  /** GT_*: 2 objective, 3 stopwatch, 4 campaign, 5 last man standing, 6 the players vote for the map. */
  gameType: number;
  bounds: Bounds | null;
  /** The height at which each floor's picture ends, the lowest first. */
  layers: readonly number[];
  /** Where the pictures are in a pack, without an ending; one for each floor. */
  pictures: readonly string[];
  briefing: Readonly<Record<Side | "watch", string>>;
  /** What each side has to do, in the map's own words; counted from 1 in the server's texts. */
  objectives: readonly Readonly<Record<Side, readonly string[]>>[];
  /** The weapons that take charge. */
  charging: ReadonlySet<number>;
  /** The key of each weapon. */
  banks: ReadonlyMap<number, number>;
  chargeTimes: Readonly<Record<Side, readonly number[]>>;
}

/** onMap's text, or null for one this page can't read. */
export function readMap(json: string): GameMap | null {
  let made: unknown;
  try {
    made = JSON.parse(json);
  } catch {
    return null;
  }
  const read = MapText.safeParse(made);
  if (!read.success) return null;
  const { bounds, briefing, objectives, weapons, ...map } = read.data;
  return {
    name: map.name,
    title: plain(map.longName) || map.name,
    gameType: map.gameType,
    bounds: bounds && { left: bounds[0], top: bounds[1], right: bounds[2], bottom: bounds[3] },
    layers: map.layers,
    pictures: map.pictures,
    briefing: {
      axis: linesOf(briefing.axis).join(" "),
      allies: linesOf(briefing.allies).join(" "),
      watch: linesOf(briefing.neutral).join(" "),
    },
    objectives: objectives.map(({ axis, allies }) => ({ axis: linesOf(axis), allies: linesOf(allies) })),
    charging: new Set(weapons.filter(({ charge }) => charge).map(({ id }) => id)),
    banks: new Map(
      weapons.flatMap(({ id, bank, other }) =>
        other ? [[id, bank] as const, [other, bank] as const] : [[id, bank] as const],
      ),
    ),
    chargeTimes: map.chargeTimes,
  };
}

export const chargeTime = (map: GameMap, side: Side, cls: ClassName): number =>
  map.chargeTimes[side][classNumber(cls)] ?? 0;

/** A point on the picture, 0 to 1 from its left and from its top. Outside of it the numbers go on. */
export interface OnPicture {
  left: number;
  top: number;
}
export const onPicture = (bounds: Bounds, at: Readonly<{ x: number; y: number }>): OnPicture => ({
  left: (at.x - bounds.left) / (bounds.right - bounds.left),
  top: (at.y - bounds.top) / (bounds.bottom - bounds.top),
});
/** The picture's width for a height of 1. */
export const ratioOf = ({ left, top, right, bottom }: Bounds): number => Math.abs((right - left) / (bottom - top)) || 1;

/** The floor somebody at a height is on, for a map with more than one picture. */
export function floorOf(layers: readonly number[], z: number): number {
  const floor = layers.findIndex((end) => z <= end);
  return floor < 0 ? Math.max(0, layers.length - 1) : floor;
}

/* ---- The squares the game names in the side's chat: letters from the left, numbers from the top ---- */

const STEP = 1200;
const LEAST_SQUARES = 7;

/** The step of the lines, and where the first one is: the rest of the picture is shared by both ends. */
function lines(from: number, size: number): { step: number; start: number; count: number } {
  let step = STEP;
  while (size / step < LEAST_SQUARES) step -= 50;
  const squares = size / step;
  return { step, start: from + 0.5 * (squares - Math.floor(squares)) * step, count: Math.floor(squares) };
}

export interface Grid {
  /** The lines' places on the picture, 0 to 1. */
  columns: readonly number[];
  rows: readonly number[];
  /** Half a square: names stand in the middle between two lines. */
  width: number;
  height: number;
}
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const columnName = (column: number): string => LETTERS[column] ?? "?";

export function gridOf(bounds: Bounds): Grid {
  const size = { x: bounds.right - bounds.left, y: bounds.top - bounds.bottom };
  const x = lines(0, size.x);
  const y = lines(0, size.y);
  const places = ({ step, start, count }: typeof x, whole: number) =>
    Array.from({ length: count + 1 }, (_, i) => (start + i * step) / whole);
  return {
    columns: places(x, size.x),
    rows: places(y, size.y),
    width: x.step / size.x,
    height: y.step / size.y,
  };
}

/** The square somebody is in, "D 3", as the original tells it. */
export function squareOf(bounds: Bounds | null, at: Readonly<{ x: number; y: number }>): string | null {
  if (!bounds) return null;
  const x = lines(0, bounds.right - bounds.left);
  const y = lines(0, bounds.top - bounds.bottom);
  const column = Math.max(0, Math.trunc((at.x - bounds.left - x.start) / x.step));
  const row = Math.max(0, Math.trunc((bounds.top - at.y - y.start) / y.step));
  return `${columnName(column)} ${row}`;
}
