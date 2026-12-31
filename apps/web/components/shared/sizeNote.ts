// The picture sizes a player picks from, and what each costs in their window.
import { fewerPixels } from "@/lib/game/setup/graphics";
import { type Box, pictureSize, type PictureSize } from "@/lib/shared/pictureSize";

export const SIZES: readonly { value: PictureSize; label: string }[] = [
  { value: "720", label: "720p" },
  { value: "1080", label: "1080p" },
  { value: "native", label: "Native" },
];

/** What a picture size draws in this window, and how much less that is than every pixel of the screen. */
export function sizeNote(size: PictureSize, box: Box): { size: string; note: string; share: number } {
  const picture = pictureSize({ size }, box);
  const less = fewerPixels(size, box.width, box.height, box.ratio);
  return {
    size: `${picture.width} × ${picture.height}`,
    note:
      less === 1
        ? "every pixel this window has."
        : `stretched to the window. ${less.toFixed(1)}× fewer pixels than Native, for more frames.`,
    share: 1 / less,
  };
}
