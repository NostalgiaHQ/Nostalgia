// A field map: a map seen from above, drawn as an army would have on paper (the owner's pick of 2026-12-31): the ground
// players walk pale, rooms brown and hatched, what stands between them dark, walls inked, brown lines of height, blue
// water, and the rest old paper. Everything comes from the map file's shapes; none of the game's pictures are in it.
import type { Level } from "../level";
import type { Rgb } from "../resample";
import type { Vec3 } from "../vector";
import { type Frame, fieldFrame } from "./frame";
import { blur, ease } from "./grid";
import { readRelief } from "./relief";

/** The paper's own colour, flat at the picture's edges, so the page can go on with it (Front.module.scss's $paper). */
export const PAPER: Rgb = [206, 192, 152];
const LOW: Rgb = [232, 222, 186];
const HIGH: Rgb = [216, 198, 142];
const ROOM: Rgb = [205, 170, 122];
const HATCH: Rgb = [150, 112, 72];
const SOLID: Rgb = [126, 104, 72];
const WATER: Rgb = [142, 176, 178];
const CONTOUR: Rgb = [150, 104, 60];
const EDGE: Rgb = [84, 62, 38];
const INK: Rgb = [46, 34, 22];
/** Game units between the lines of height. */
const CONTOUR_UNITS = 48;
/** How far past the ground the dark of what stands around it goes, in game units. */
const AROUND = 200;

/** The same speckle every time a map is drawn. */
function speckle(cells: number): Float32Array {
  let seed = 7;
  return Float32Array.from({ length: cells }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
}

export type FieldMap = { frame: Frame; rgb: Uint8Array };

/** Draws the map around `ground` (walkedGround). Throws for a map nobody can walk. */
export function drawFieldMap(level: Pick<Level, "faces">, ground: readonly Vec3[]): FieldMap {
  if (!ground.length) throw new Error("There is no ground to draw.");
  const frame = fieldFrame(ground);
  const { width, height, unitsPerPixel } = frame;
  const cells = width * height;
  const { top, water, floor, walked, roofed } = readRelief(level, ground, frame);
  const pixels = (units: number) => Math.max(1, Math.round(units / unitsPerPixel));

  let lowest = Infinity;
  let highest = -Infinity;
  for (let i = 0; i < cells; i++) {
    if (!walked[i]) continue;
    lowest = Math.min(lowest, floor[i]!);
    highest = Math.max(highest, floor[i]!);
  }
  const heights = floor.map((z, i) => (walked[i] ? z : Number.isFinite(top[i]!) ? top[i]! : lowest));
  // Where the surface drops away: the edges of roofs, walls and quays.
  const drops = new Float32Array(cells);
  for (let i = 0; i + width < cells; i++) {
    const drop = Math.max(Math.abs(top[i]! - top[i + 1]!), Math.abs(top[i]! - top[i + width]!));
    if (Number.isFinite(drop) && drop > 26) drops[i] = Math.min(1, drop / 90);
  }

  const soft = blur(walked, width, 1);
  const rooms = blur(roofed, width, 1);
  const wet = blur(water, width, 2);
  const edges = blur(drops, width, 1, 1);
  const outline = blur(walked, width, pixels(10));
  const around = blur(walked, width, pixels(AROUND));
  const slopes = blur(heights, width, pixels(20));
  const grain = speckle(cells);
  const stains = blur(grain, width, 24);

  const rgb = new Uint8Array(cells * 3);
  const at: [number, number, number] = [0, 0, 0];
  const mix = (to: Rgb, amount: number) => {
    for (const k of [0, 1, 2] as const) at[k] += (to[k] - at[k]) * amount;
  };
  for (let i = 0; i < cells; i++) {
    const x = i % width;
    const y = (i - x) / width;
    const on = soft[i]!;
    const inside = rooms[i]! * on;
    const outside = 1 - rooms[i]!;
    // How far in from the picture's edge, where everything fades into flat paper.
    const rim = ease(0, 0.06, Math.min(x / width, 1 - (x + 1) / width, y / height, 1 - (y + 1) / height));
    const standing = (1 - on) * ease(0.12, 0.3, around[i]!);
    at[0] = PAPER[0];
    at[1] = PAPER[1];
    at[2] = PAPER[2];
    mix(SOLID, standing * 0.9);
    const rise = ease(0, 1, (slopes[i]! - lowest) / Math.max(1, highest - lowest));
    mix(
      [LOW[0] + (HIGH[0] - LOW[0]) * rise, LOW[1] + (HIGH[1] - LOW[1]) * rise, LOW[2] + (HIGH[2] - LOW[2]) * rise],
      on,
    );
    mix(ROOM, inside * 0.8);
    if ((x + y) % 7 < 2) mix(HATCH, inside * 0.5);
    mix(WATER, Math.min(1, wet[i]! * 1.1) * 0.85 * outside);
    const paper = 1 + ((grain[i]! - 0.5) * 0.03 + (stains[i]! - 0.5) * 0.8) * rim;
    for (const k of [0, 1, 2] as const) at[k] *= paper;
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1) {
      const steep = Math.hypot(slopes[i + 1]! - slopes[i - 1]!, slopes[i + width]! - slopes[i - width]!) / 2;
      // Flat ground has no lines, and a wall is no slope.
      if (steep > 0.15 && steep < 14) {
        const lines = slopes[i]! / CONTOUR_UNITS;
        const away = (Math.abs(lines - Math.round(lines)) * CONTOUR_UNITS) / steep;
        mix(CONTOUR, (1 - ease(0.5, 1.3, away)) * 0.5 * outside * (1 - standing));
      }
    }
    mix(EDGE, Math.min(1, edges[i]! * 1.4) * (0.22 + 0.4 * standing));
    mix(INK, ease(0.06, 0.3, outline[i]!) * (1 - ease(0.6, 0.88, outline[i]!)) * 0.95);
    for (const k of [0, 1, 2] as const)
      rgb[i * 3 + k] = Math.max(0, Math.min(255, Math.round(PAPER[k] + (at[k] - PAPER[k]) * rim)));
  }
  return { frame, rgb };
}
