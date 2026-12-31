// The part of the map the large map shows: all of it, or closer around a place, never beyond the picture's edges.
import type { OnPicture } from "../hud/map";

export interface MapWindow {
  /** How many times closer than the whole map: 1 shows all of it. */
  zoom: number;
  /** Its middle on the picture, 0 to 1. */
  left: number;
  top: number;
}
export const WHOLE: MapWindow = { zoom: 1, left: 0.5, top: 0.5 };
const ZOOMS = [1, 1.5, 2.2, 3.2] as const;

const within = (middle: number, zoom: number): number => Math.min(1 - 0.5 / zoom, Math.max(0.5 / zoom, middle));

/** One step closer to `around`, or one back. */
export function zoomedTo({ zoom }: MapWindow, closer: boolean, around: OnPicture): MapWindow {
  const at = ZOOMS.findIndex((one) => one >= zoom) + (closer ? 1 : -1);
  const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at))]!;
  return { zoom: next, left: within(around.left, next), top: within(around.top, next) };
}

/** Where a point of the picture is in the window, 0 to 1. Outside of it the numbers go on. */
export const inWindow = ({ zoom, left, top }: MapWindow, at: OnPicture): OnPicture => ({
  left: (at.left - left) * zoom + 0.5,
  top: (at.top - top) * zoom + 0.5,
});
export const isInside = ({ left, top }: OnPicture): boolean => left >= 0 && left <= 1 && top >= 0 && top <= 1;

/** Where the picture itself lies, in shares of the window. */
export const pictureIn = (window: MapWindow) => ({ ...inWindow(window, { left: 0, top: 0 }), size: window.zoom });
