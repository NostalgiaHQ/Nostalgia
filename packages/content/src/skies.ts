// Nostalgia's own skies for Counter-Strike's maps. packages/content/skies holds six pictures a sky, under the name maps
// ask for it by; a build turns them into the files the engine reads (buildSkies), in a folder laid out as cstrike/ that
// a content host takes as a pack: its skies replace the game's and the map pack's of the same name. Node only.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/**
 * What buildSkies uses of sharp. Each app builds with its own copy and hands it in; its types aren't imported, since an
 * app installed on its own has none where this package looks for them.
 */
interface Picture {
  resize(width: number, height: number, options: { withoutEnlargement: boolean }): Picture;
  removeAlpha(): Picture;
  png(options: { palette: boolean; colours: number; dither: number }): Picture;
  raw(): Picture;
  toBuffer(): Promise<Uint8Array>;
  toBuffer(options: {
    resolveWithObject: true;
  }): Promise<{ data: Uint8Array; info: { width: number; height: number } }>;
}
type OpenPicture = (input: string | Uint8Array) => Picture;

/** The skies' folder in a build. */
export const SKIES = "skies";
/** A sky's sides, as the engine names them: above, below and the four around. */
export const SKY_SIDES = ["up", "dn", "lf", "rt", "ft", "bk"] as const;
/** The widest side shipped. More looks the same in the game, and the files grow with its square. */
const MAX_SIZE = 768;
const COLORS = 256;

/** The skies' pictures in the repository at `repo`. */
export const skySources = (repo: string): string => resolve(repo, "packages", "content", "skies");

/**
 * An uncompressed TGA with a palette, the smallest kind the engine's sky loader reads. `rgb` is three bytes a pixel, the
 * top row first, with at most 256 different colours.
 */
export function paletteTga(width: number, height: number, rgb: Uint8Array): Uint8Array {
  if (rgb.length !== width * height * 3)
    throw new Error(`${width} x ${height} pixels need ${width * height * 3} bytes`);
  const palette = new Map<number, number>();
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const color = (rgb[i * 3]! << 16) | (rgb[i * 3 + 1]! << 8) | rgb[i * 3 + 2]!;
    let index = palette.get(color);
    if (index === undefined) {
      index = palette.size;
      if (index === COLORS) throw new Error("more than 256 colours");
      palette.set(color, index);
    }
    pixels[i] = index;
  }
  const HEADER = 18;
  const out = new Uint8Array(HEADER + COLORS * 3 + pixels.length);
  const view = new DataView(out.buffer);
  out[1] = 1; // has a palette
  out[2] = 1; // uncompressed, by palette
  view.setUint16(5, COLORS, true);
  out[7] = 24; // bits a palette entry
  view.setUint16(12, width, true);
  view.setUint16(14, height, true);
  out[16] = 8; // bits a pixel
  out[17] = 0x20; // the top row first
  for (const [color, index] of palette) {
    const at = HEADER + index * 3;
    out[at] = color & 255;
    out[at + 1] = (color >> 8) & 255;
    out[at + 2] = color >> 16;
  }
  out.set(pixels, HEADER + COLORS * 3);
  return out;
}

/** The skies in `from`, by name. */
export const skyNames = (from: string): string[] =>
  readdirSync(from, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

/**
 * Writes every sky in `from` into `to`, a folder laid out as cstrike/ (gfx/env/<sky><side>.tga), and returns their
 * names. A file newer than its picture is left alone. Throws when a sky lacks a side.
 */
export async function buildSkies(from: string, to: string, sharp: OpenPicture): Promise<string[]> {
  const names = skyNames(from);
  const sides = names.flatMap((name) =>
    SKY_SIDES.map((side) => ({
      source: join(from, name, `${side}.webp`),
      target: join(to, "gfx", "env", `${name}${side}.tga`),
    })),
  );
  const missing = sides.filter(({ source }) => !existsSync(source));
  if (missing.length) throw new Error(`Sky pictures missing: ${missing.map(({ source }) => source).join(", ")}`);
  await Promise.all(
    sides.map(async ({ source, target }) => {
      const built = statSync(target, { throwIfNoEntry: false });
      if (built && built.mtimeMs > statSync(source).mtimeMs) return;
      const png = await sharp(source)
        .resize(MAX_SIZE, MAX_SIZE, { withoutEnlargement: true })
        .removeAlpha()
        .png({ palette: true, colours: COLORS, dither: 1 })
        .toBuffer();
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, paletteTga(info.width, info.height, data));
    }),
  );
  return names;
}
