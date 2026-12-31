// Signs of near objectives wait at the edge of the picture when their place is beside or behind the player. In the corners
// they would lie on the HUD's own numbers: there they go along the corner's edge instead.
import type { PictureSize } from "./world";

/** A corner of the picture the HUD has, in the HUD's own pixels. */
interface Corner {
  right: boolean;
  bottom: boolean;
  width: number;
  height: number;
}
/** A face of the fireteam with its room. */
const FACE = 74;

/** A line of the chat, and a question over it. */
const LINE = 29;
const QUESTION = 90;

export interface LowerLeft {
  /** Faces of the fireteam; null: there is no fireteam. */
  mates: number | null;
  /** Lines of the chat. */
  lines: number;
  asks: boolean;
}
/** The corners as they are now, with room for half a sign's words beside them, and for the sign over its place. */
export function cornersOf({ mates, lines, asks }: LowerLeft): readonly Corner[] {
  const said = lines * LINE + (asks ? QUESTION : 0);
  // The player's own numbers, the fireteam's name over them, and its faces.
  const own = mates === null ? 165 : mates > 0 ? 305 : 200;
  return [
    { right: false, bottom: false, width: 260, height: 235 },
    { right: true, bottom: false, width: 330, height: 175 },
    {
      right: false,
      bottom: true,
      width: Math.max(said > 0 ? 440 : 300, 90 + (mates ?? 0) * FACE),
      height: own + said,
    },
    { right: true, bottom: true, width: 320, height: 165 },
  ];
}

/** The place itself, or the nearest one outside the corners. `scale`: how large the HUD draws. */
export function clearOf(
  { left, top }: Readonly<{ left: number; top: number }>,
  { width, height }: PictureSize,
  corners: readonly Corner[],
  scale: number,
): { left: number; top: number } {
  for (const corner of corners) {
    // How far it is from the two outer edges, and how far it would have to go.
    const across = corner.width * scale - (corner.right ? width - left : left);
    const down = corner.height * scale - (corner.bottom ? height - top : top);
    if (across <= 0 || down <= 0) continue;
    return across < down
      ? { left: left + (corner.right ? -across : across), top }
      : { left, top: top + (corner.bottom ? -down : down) };
  }
  return { left, top };
}

/** Half a sign with its words, and how far over and under the crosshair its foot still lets it touch that. */
const AIM = { across: 64, over: 12, under: 58 };

/** Whether a sign lies on the crosshair: it goes faint there, so it doesn't hide whom the player aims at. */
export function onAim(
  { left, top }: Readonly<{ left: number; top: number }>,
  { width, height }: PictureSize,
  scale: number,
): boolean {
  const under = (top - height / 2) / scale;
  return Math.abs(left - width / 2) < AIM.across * scale && under > -AIM.over && under < AIM.under;
}
