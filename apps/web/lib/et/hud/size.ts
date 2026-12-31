// How large the HUD draws for the size of the game's picture. It is drawn for 1440 x 900 and grows with a larger one, to
// three times at most. On a smaller picture it shrinks slower than the picture, so that its numbers can still be read.
import type { PictureSize } from "./world";

/** The picture that the HUD and the menus are drawn for, in CSS pixels, and how much larger than there they get at most. */
export const DRAWN_FOR: PictureSize = { width: 1440, height: 900 };
export const MOST = 3;
/** How much of its own size it keeps, by how much of DRAWN_FOR the picture has: a phone, a small window, all of it. */
const STEPS = [
  [0.43, 0.74],
  [0.71, 0.92],
  [1, 1],
] as const;

export function hudScale({ width, height }: PictureSize): number {
  const fit = Math.min(width / DRAWN_FOR.width, height / DRAWN_FOR.height);
  if (!Number.isFinite(fit) || fit <= 0) return 1;
  if (fit >= 1) return Math.min(MOST, Math.round(fit * 100) / 100);
  const next = STEPS.findIndex(([share]) => fit <= share);
  const [toShare, toScale] = STEPS[next]!;
  const from = STEPS[next - 1];
  if (!from) return toScale;
  const [fromShare, fromScale] = from;
  const part = (fit - fromShare) / (toShare - fromShare);
  return Math.round((fromScale + (toScale - fromScale) * part) * 100) / 100;
}
