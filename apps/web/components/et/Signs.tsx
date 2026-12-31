// The signs of Enemy Territory's HUD and menus: classes, skills, objectives, tools, sides and ranks. All are our own
// drawings, square, in the colour of the text around them. With `label` a screen reader says it.
import type { Sign } from "@/lib/et/hud/art";
import type { Side } from "@/lib/et/hud/classes";
import { DrawingSvg } from "./drawings/Drawing";
import { RANK_DRAWINGS } from "./drawings/ranks";
import { SIGN_DRAWINGS } from "./drawings/signs";

interface Look {
  /** Its side in px. */
  size?: number;
  className?: string;
  label?: string;
}

const SQUARE = "0 0 24 24";

export const SignIcon = ({ sign, size = 24, ...look }: Look & { sign: Sign }) => (
  <DrawingSvg parts={SIGN_DRAWINGS[sign]} box={SQUARE} width={size} height={size} {...look} />
);

/** A star for the Allies, a bar cross for the Axis. */
export const SideIcon = ({ side, ...look }: Look & { side: Side }) => (
  <SignIcon sign={side === "axis" ? "bar" : "star"} {...look} />
);

/** level: 0 to 10, as RankView's. */
export const RankIcon = ({ level, size = 24, ...look }: Look & { level: number }) => (
  <DrawingSvg
    parts={RANK_DRAWINGS[Math.max(0, Math.min(level, RANK_DRAWINGS.length - 1))]!}
    box={SQUARE}
    width={size}
    height={size}
    {...look}
  />
);
