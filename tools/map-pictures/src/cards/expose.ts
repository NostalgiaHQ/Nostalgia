// A frame made bright enough to tell maps apart when it is small: many are lit for a dark room.
import type { Frame } from "../raster";

/** How bright the map is to be as a whole, from 0 to 1. */
const AIM = 0.36;
/** A darker map is brightened no more than this, as its noise would show. */
const MOST = 2.6;

/** The middle brightness of what is drawn: a few lamps or a black pit don't move it. */
function middle({ color, covered }: Frame): number {
  const counts = new Uint32Array(256);
  let drawn = 0;
  covered.forEach((on, i) => {
    if (!on) return;
    const bright = 0.3 * color[i * 3]! + 0.59 * color[i * 3 + 1]! + 0.11 * color[i * 3 + 2]!;
    counts[Math.min(255, Math.floor(bright * 255))]!++;
    drawn++;
  });
  let seen = 0;
  return counts.findIndex((count) => (seen += count) * 2 >= drawn) / 255;
}

/** The frame brightened towards the aim. What gets bright bends towards white and never reaches past it. */
export function expose(frame: Frame): Frame {
  const gain = Math.min(MOST, AIM / Math.max(middle(frame), 0.01));
  if (gain <= 1) return frame;
  const bend = (value: number) => (value * gain) / (1 + Math.min(value, 1) * (gain - 1));
  return { ...frame, color: frame.color.map(bend) };
}
