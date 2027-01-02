// Šiauliai boulevard's textures: pieces of photographs with a free licence, straightened and made to repeat, and what is
// drawn to go with them. They are kept as PNG files; whose photographs they are is in textures/siauliai/CREDITS.md.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import type { Colour, Picture } from "./ownTextures.ts";

const FOLDER = join(import.meta.dirname, "..", "textures", "siauliai");
/** What one sees through in between. In their files that is pure blue. */
const MASKED = new Set(["tree", "bush", "guard", "rail", "flower", "chain"]);

/** The name the map knows one of them by, such as `street("slab")`. */
export const street = (file: string): string => `${MASKED.has(file) ? "{" : ""}TDS_${file.toUpperCase()}`;

export type Pixels = { width: number; height: number; rgb: Uint8Array };

/** Reads a PNG of eight bits a colour, without transparency or interlacing, which is how these are kept. */
export function readPng(file: Buffer): Pixels {
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  if (file.toString("latin1", 1, 4) !== "PNG" || file[24] !== 8 || file[25] !== 2 || file[28] !== 0)
    throw new Error("only a PNG with three colours of eight bits, not interlaced");
  const parts: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    if (file.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(file.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const wide = width * 3;
  const rgb = new Uint8Array(wide * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (wide + 1)]!;
    for (let x = 0; x < wide; x++) {
      const left = x >= 3 ? rgb[y * wide + x - 3]! : 0;
      const up = y ? rgb[(y - 1) * wide + x]! : 0;
      const corner = x >= 3 && y ? rgb[(y - 1) * wide + x - 3]! : 0;
      rgb[y * wide + x] = raw[y * (wide + 1) + 1 + x]! + guess(filter, left, up, corner);
    }
  }
  return { width, height, rgb };
}

/** What a PNG's filter expects a value to be, by the ones before it. */
function guess(filter: number, left: number, up: number, corner: number): number {
  if (filter === 0) return 0;
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  const all = left + up - corner;
  const [a, b, c] = [Math.abs(all - left), Math.abs(all - up), Math.abs(all - corner)];
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

const clear = ([red, green, blue]: Colour) => red === 0 && green === 0 && blue === 255;

export const streetPictures = (): Picture[] =>
  readdirSync(FOLDER)
    .filter((file) => file.endsWith(".png"))
    .toSorted()
    .map((file) => {
      const { width, height, rgb } = readPng(readFileSync(join(FOLDER, file)));
      return {
        name: street(file.slice(0, -4)),
        width,
        height,
        at: (x, y) => {
          const i = (y * width + x) * 3;
          const colour: Colour = [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!];
          return clear(colour) ? undefined : colour;
        },
      };
    });
