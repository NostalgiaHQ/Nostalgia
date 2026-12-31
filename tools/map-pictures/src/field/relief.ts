// What the field map is drawn from: how high the map is under each pixel seen from above, and where that is water.
import type { Level } from "../level";
import type { Vec3 } from "../vector";
import { FEET } from "../adverts/reach";
import type { Frame } from "./frame";

export type Relief = {
  /** The highest surface, in game units; -Infinity where there is none. */
  top: Float32Array;
  /** 1 where that surface is water. */
  water: Float32Array;
  /** The highest floor players walk, -Infinity where they don't; 1 where they do; and 1 where a roof is over all of it. */
  floor: Float32Array;
  walked: Float32Array;
  roofed: Float32Array;
};

const WATER = /^!|water/;
/** Half as wide as a player: how far the ground goes on past the places their middle can be. */
const HALF = 16;
/** Something this far over a floor is a roof, not a kerb or a crate. */
const ROOF = 60;

export function readRelief(level: Pick<Level, "faces">, ground: readonly Vec3[], frame: Frame): Relief {
  const { width, height, unitsPerPixel } = frame;
  const cells = width * height;
  const top = new Float32Array(cells).fill(-Infinity);
  const water = new Float32Array(cells);
  for (const face of level.faces) {
    // Seen from above, and not a fence or a tree: their holes would cut the ground under them up.
    if (face.normal[2] <= 0.02 || face.texture.startsWith("{")) continue;
    const wet = WATER.test(face.texture) ? 1 : 0;
    const points = face.points.map((p) => [...frame.at(p[0], p[1]), p[2]] as const);
    const a = points[0]!;
    for (let k = 1; k + 1 < points.length; k++) {
      const [b, c] = [points[k]!, points[k + 1]!];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-9) continue;
      const [left, right] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])];
      const [upper, lower] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])];
      for (let y = Math.max(0, Math.floor(upper)); y <= Math.min(height - 1, Math.ceil(lower)); y++) {
        for (let x = Math.max(0, Math.floor(left)); x <= Math.min(width - 1, Math.ceil(right)); x++) {
          const [px, py] = [x + 0.5, y + 0.5];
          const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
          const v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
          const w = 1 - u - v;
          if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
          const z = u * a[2] + v * b[2] + w * c[2];
          const i = y * width + x;
          if (z <= top[i]!) continue;
          top[i] = z;
          water[i] = wet;
        }
      }
    }
  }

  const floor = new Float32Array(cells).fill(-Infinity);
  const walked = new Float32Array(cells);
  const open = new Uint8Array(cells);
  const reach = Math.round(HALF / unitsPerPixel);
  for (const [x, y, z] of ground) {
    const [cx, cy] = frame.at(x, y).map(Math.floor) as [number, number];
    const feet = z - FEET;
    const over = cy * width + cx;
    // Deep water is over a swimmer's head too, but it is no roof.
    const outside = water[over] === 1 || !(top[over]! > feet + ROOF);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const i = (cy + dy) * width + cx + dx;
        walked[i] = 1;
        if (outside) open[i] = 1;
        if (feet > floor[i]!) floor[i] = feet;
      }
    }
  }
  const roofed = walked.map((on, i) => (on && !open[i] ? 1 : 0));
  return { top, water, floor, walked, roofed };
}
