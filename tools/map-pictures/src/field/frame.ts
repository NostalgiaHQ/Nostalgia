// Where a field map lies on its map: four by three around the ground players walk, turned so its long side lies across.
// It is told as Day of Defeat tells its own maps' places (@nostalgia/protocol/fieldMaps), so the page reads both alike.
import type { FieldPlacement } from "@nostalgia/protocol/fieldMaps";
import type { Vec3 } from "../vector";

/** What a picture's width at zoom 1 is in game units, and its shape. */
export const WORLD = 8192;
const ASPECT = 4 / 3;
/** Paper around the ground, in game units, and game units a pixel covers. */
const MARGIN = 400;
const UNITS_PER_PIXEL = 4;
/** The widest a picture gets, for a map larger than this many pixels take. */
const WIDEST = 2400;

export type Frame = FieldPlacement & {
  width: number;
  height: number;
  unitsPerPixel: number;
  /** The pixel a point of the map is at, not rounded: across and down. */
  at(x: number, y: number): [number, number];
};

export function fieldFrame(ground: readonly Vec3[]): Frame {
  const low = [Infinity, Infinity];
  const high = [-Infinity, -Infinity];
  for (const place of ground)
    for (const k of [0, 1] as const) {
      low[k] = Math.min(low[k]!, place[k]);
      high[k] = Math.max(high[k]!, place[k]);
    }
  const [east, north] = [high[0]! - low[0]!, high[1]! - low[1]!].map((side) => side + 2 * MARGIN) as [number, number];
  // As the game has it: turned with y up, otherwise x is up and y to the left.
  const rotated = east >= north;
  const wide = Math.max(rotated ? east : north, (rotated ? north : east) * ASPECT);
  // Rounded down, so the picture is never narrower than the ground needs.
  const zoom = Math.floor((WORLD / wide) * 1000) / 1000;
  const x = Math.round((low[0]! + high[0]!) / 2);
  const y = Math.round((low[1]! + high[1]!) / 2);
  const width = Math.min(WIDEST, Math.ceil(WORLD / zoom / UNITS_PER_PIXEL / 8) * 8);
  const height = (width * 3) / 4;
  const unitsPerPixel = WORLD / zoom / width;
  return {
    x,
    y,
    zoom,
    rotated,
    width,
    height,
    unitsPerPixel,
    at: (px, py) => {
      const [across, up] = rotated ? [px - x, py - y] : [y - py, px - x];
      return [width / 2 + across / unitsPerPixel, height / 2 - up / unitsPerPixel];
    },
  };
}
