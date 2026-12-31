// The map's picture from above, and where things in the world are on it. The pictures are the game's own
// (overviews/<map>.bmp): 256-colour bitmaps, four by three, which the game lays on the world by a middle and a zoom. Pure.
import type { Picture } from "../model/picture";
import type { MapView, Spot } from "./client";

/** The world is 8192 units across, and a picture of a map four by three. */
export const WORLD = 8192;
export const SHEET_ASPECT = 4 / 3;

/** Where a spot is on the picture, in shares of its width and height; beyond 0 to 1 it is off it. */
export function placeOn({ x, y, zoom, rotated }: MapView["picture"], spot: Pick<Spot, "x" | "y">) {
  const wide = WORLD / (zoom || 1);
  const high = wide / SHEET_ASPECT;
  return rotated
    ? { left: 0.5 + (spot.x - x) / wide, top: 0.5 - (spot.y - y) / high }
    : { left: 0.5 - (spot.y - y) / wide, top: 0.5 - (spot.x - x) / high };
}

/** How far to turn an upward arrow for one facing `yaw`, in degrees clockwise. */
export const facing = ({ rotated }: MapView["picture"], yaw: number): number => (rotated ? 90 - yaw : -yaw);

export const onPicture = ({ left, top }: { left: number; top: number }): boolean =>
  left >= 0 && left <= 1 && top >= 0 && top <= 1;

const isMapName = (map: string) => /^\w[\w.-]{0,62}$/.test(map);
/** The game path of a map's picture; undefined for a name that isn't a map's. */
export const overviewPath = (map: string): string | undefined =>
  isMapName(map) ? `dod/overviews/${map.toLowerCase()}.bmp` : undefined;

/** How unlike the ground around the map a colour is before it shows whole. */
const EDGE = 40;

/**
 * A map's picture with what surrounds the map see-through: each has one plain colour there, its first pixel's.
 * Throws for a file of another kind.
 */
export function overviewPicture(bytes: Uint8Array): Picture {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 54 || view.getUint16(0, true) !== 0x4d42) throw new Error("Not a bitmap.");
  const pixels = view.getUint32(10, true);
  const palette = 14 + view.getUint32(14, true);
  const width = view.getInt32(18, true);
  const rows = view.getInt32(22, true);
  const height = Math.abs(rows);
  const stride = (width + 3) & ~3;
  if (view.getUint16(28, true) !== 8 || view.getUint32(30, true) !== 0) throw new Error("Not a 256-colour bitmap.");
  if (width <= 0 || width > 4096 || height > 4096 || pixels + stride * height > bytes.length)
    throw new Error("The bitmap is cut short.");
  const colour = (index: number) => {
    const at = palette + index * 4;
    return [bytes[at + 2] ?? 0, bytes[at + 1] ?? 0, bytes[at] ?? 0] as const;
  };
  // Rows run upwards unless the height is negative.
  const row = (y: number) => pixels + (rows > 0 ? height - 1 - y : y) * stride;
  const ground = colour(bytes[row(0)]!);
  const table = Array.from({ length: 256 }, (_, i) => {
    const [r, g, b] = colour(i);
    const unlike = Math.max(Math.abs(r - ground[0]), Math.abs(g - ground[1]), Math.abs(b - ground[2]));
    return [r, g, b, Math.min(255, Math.round((unlike / EDGE) * 255))] as const;
  });
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = row(y);
    for (let x = 0; x < width; x++) data.set(table[bytes[from + x]!]!, (y * width + x) * 4);
  }
  return { width, height, data };
}

/** A map's name for a reader: "Anzio" for dod_anzio. */
export function mapTitle(map: string): string {
  const bare = map.replace(/^dod_/i, "").replaceAll("_", " ");
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}
