// The picture of the map under the radar and the large map: the game's own, out of the player's packs, in the brass of
// our HUD. It is made in the browser each time and never kept.
import { type Picture, readTga } from "../../shared/packFiles";
import type { PackReader } from "./packs";

/** The colours of the brass look, dark to light, as red, green and blue. */
const BRASS: readonly (readonly [number, number, number])[] = [
  [16, 12, 7],
  [58, 46, 29],
  [122, 100, 66],
  [196, 170, 122],
  [240, 224, 188],
];
/** How much of its own colour a picture keeps: water and grass stay apart from sand. */
const OWN = 0.28;

/** The brass of a light from 0 to 255. */
export function brass(light: number): readonly [number, number, number] {
  const at = (Math.min(255, Math.max(0, light)) / 255) * (BRASS.length - 1);
  const from = BRASS[Math.min(BRASS.length - 2, Math.floor(at))]!;
  const to = BRASS[Math.min(BRASS.length - 1, Math.floor(at) + 1)]!;
  const part = at - Math.min(BRASS.length - 2, Math.floor(at));
  return [0, 1, 2].map((i) => Math.round(from[i]! + (to[i]! - from[i]!) * part)) as [number, number, number];
}

/** The same picture in brass. Its darkest and its lightest spread over all of the tones, so that a dull one reads too. */
export function toned({ width, height, pixels }: Picture): Picture {
  const light = (i: number) => pixels[i]! * 0.3 + pixels[i + 1]! * 0.59 + pixels[i + 2]! * 0.11;
  const count = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) count[Math.round(light(i))]!++;
  // A hundredth at each end may be a frame or a spot.
  const edge = (width * height) / 100;
  const find = (order: readonly number[]) => {
    let seen = 0;
    return order.find((n) => (seen += count[n]!) > edge) ?? order[0]!;
  };
  const all = [...count.keys()];
  const low = find(all);
  const high = Math.max(low + 1, find(all.toReversed()));
  const tones = all.map((n) => brass(((n - low) / (high - low)) * 255));
  const made = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const was = light(i);
    const tone = tones[Math.round(was)]!;
    // Its own colour is how far each part is from the picture's grey.
    for (let c = 0; c < 3; c++) made[i + c] = tone[c]! + (pixels[i + c]! - was) * OWN;
    made[i + 3] = 255;
  }
  return { width, height, pixels: made };
}

export interface MapPictures {
  /**
   * The pictures of a map's floors as addresses, the lowest first; null where a pack has none. Each is made once, and those
   * of the map before are given back.
   */
  floors(paths: readonly string[]): Promise<readonly (string | null)[]>;
}

/** Makes an address of a picture, and gives one back: the browser keeps the picture until then. */
export interface Addresses {
  show(picture: Picture): Promise<string | null>;
  drop(address: string): void;
}

/** `paths` come from the engine (GameMap.pictures). */
export function openMapPictures(packs: PackReader, { show, drop }: Addresses): MapPictures {
  const made = new Map<string, Promise<string | null>>();
  const make = async (path: string): Promise<string | null> => {
    if (!/^levelshots\/[\w-]{1,64}$/.test(path)) return null;
    const bytes = await packs.read(`${path}.tga`);
    const picture = bytes && readTga(bytes);
    return picture ? show(toned(picture)) : null;
  };
  const one = (path: string) => {
    const known = made.get(path);
    if (known) return known;
    const next = make(path).catch(() => null);
    made.set(path, next);
    return next;
  };
  /** Servers go through their maps for hours, in one page. */
  const forget = (paths: readonly string[]) => {
    for (const [path, address] of made) {
      if (paths.includes(path)) continue;
      made.delete(path);
      void address.then((was) => was && drop(was));
    }
  };
  return {
    floors(paths) {
      forget(paths);
      return Promise.all(paths.map(one));
    },
  };
}
