// How large the menus draw, and which of their layouts has room, by the game's picture. They are drawn for a picture of
// 1440 x 900 and grow with a larger one. On a smaller one they shrink half as fast as the picture does, so that the
// letters stay readable, and what no longer fits side by side takes turns.
import { DRAWN_FOR, MOST } from "../hud/size";

/** wide: everything side by side. middle: parts take turns. low: a very low window, or a phone on its side. */
export type Room = "wide" | "middle" | "low";
export interface MenuSize {
  zoom: number;
  room: Room;
}

/** The room the wide layouts need, in the menus' own pixels. */
const WIDE = { width: 1360, height: 872 } as const;
const LOW = 660;
/** What five classes need side by side. A narrower window draws smaller than its share, down to what can still be read. */
const NARROW = 1080;
const LEAST = 0.6;

export function menuSize({ width, height }: Readonly<{ width: number; height: number }>): MenuSize {
  const fit = Math.min(width / DRAWN_FOR.width, height / DRAWN_FOR.height);
  if (!Number.isFinite(fit) || fit <= 0) return { zoom: 1, room: "middle" };
  const share = fit >= 1 ? Math.min(MOST, fit) : Math.min(0.5 + fit / 2, Math.max(LEAST, width / NARROW));
  const zoom = Math.round(share * 100) / 100;
  const [across, down] = [width / zoom, height / zoom];
  return { zoom, room: down < LOW ? "low" : across >= WIDE.width && down >= WIDE.height ? "wide" : "middle" };
}
