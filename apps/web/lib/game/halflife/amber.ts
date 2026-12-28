// Half-Life's HUD pictures in the suit's amber. Pure, so it is tested without the game's files.
import type { Picture } from "../model/picture";

/** As Suit.module.scss's $amber. */
export const AMBER = [255, 182, 46] as const;

/**
 * The weapon pictures lie on a faint box (a brightness up to 47 of 255), which the game's own HUD adds to the picture
 * behind; and few of their lines are fully bright. The box goes, and what is this bright shows in full.
 */
const FAINT = 48;
const FULL = 190;

/** A white HUD picture (spriteMask) in amber, without its faint box. */
export function inAmber({ width, height, data }: Picture): Picture {
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) out.set([...AMBER, ((data[i + 3]! - FAINT) / (FULL - FAINT)) * 255], i);
  return { width, height, data: out };
}
