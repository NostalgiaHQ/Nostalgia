// The weapons of Enemy Territory as outlines from the side, the muzzle to the right: our own drawings, each as wide as the
// weapon is long. What has no barrel, as dynamite or a mine, is drawn with its sign, so a list can ask for everything here.
import { type Art, isShape } from "@/lib/et/hud/art";
import { DrawingSvg } from "./drawings/Drawing";
import { OUTLINES } from "./drawings/outlines";
import { SignIcon } from "./Signs";

export interface WeaponIconProps {
  art: Art;
  /** In px; the width follows. */
  height?: number;
  className?: string;
  label?: string;
}

export function WeaponIcon({ art, height = 20, ...look }: WeaponIconProps) {
  if (!isShape(art)) return <SignIcon sign={art} size={height} {...look} />;
  const [left, width, drawing] = OUTLINES[art];
  return (
    <DrawingSvg parts={drawing} box={`${left} 0 ${width} 32`} width={(width * height) / 32} height={height} {...look} />
  );
}

/** How wide a drawing is at this height. */
export const widthAt = (art: Art, height: number): number => (isShape(art) ? (OUTLINES[art][1] * height) / 32 : height);

/** How high a drawing may be, `height` at most, to be no wider than `width`: for lists with columns. */
export const heightWithin = (art: Art, height: number, width: number): number =>
  isShape(art) ? Math.min(height, (width * 32) / OUTLINES[art][1]) : Math.min(height, width);
