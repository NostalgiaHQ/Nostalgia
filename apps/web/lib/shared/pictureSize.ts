// How large an id Tech 3 engine draws: at a height the player picks, scaled by the browser to the canvas. Pure, so it is
// unit tested.
import { drawSize } from "../game/setup/graphics";

/** Heights the engine can draw at; "native" is every pixel the screen has. */
export const PICTURE_SIZES = ["720", "1080", "native"] as const;
export type PictureSize = (typeof PICTURE_SIZES)[number];

/** The box the canvas fills, in CSS pixels, and the screen's device pixels per CSS pixel. */
export type Box = { width: number; height: number; ratio: number };
export type Size = { width: number; height: number };

/** The picture the engine draws in `box`, which the browser then scales to it. Never without a pixel. */
export function pictureSize({ size }: { size: PictureSize }, box: Box): Size {
  const { width, height } = drawSize(size, box.width, box.height, box.ratio);
  return { width: Math.max(1, width), height: Math.max(1, height) };
}
