import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { expect, test } from "vitest";
import { makeMap } from "./build.ts";
import { ownPictures } from "./ownTextures.ts";
import { readPng, street, streetPictures } from "./photoTextures.ts";

const FOLDER = join(import.meta.dirname, "..", "textures", "siauliai");

/** A PNG of three colours a pixel whose rows are filtered as told; its checksums are left out, as nothing reads them. */
function png(width: number, rows: readonly (readonly [filter: number, ...bytes: number[]])[], kind = 2): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length);
    head.write(type, 4, "latin1");
    return Buffer.concat([head, data, Buffer.alloc(4)]);
  };
  const size = Buffer.alloc(13);
  size.writeUInt32BE(width, 0);
  size.writeUInt32BE(rows.length, 4);
  size.set([8, kind, 0, 0, 0], 8);
  const mark = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([mark, chunk("IHDR", size), chunk("IDAT", deflateSync(Buffer.from(rows.flat())))]);
}

test("a PNG is read whichever way its rows are filtered", () => {
  const plain = [10, 20, 30, 40, 60, 80];
  const file = png(2, [
    [0, ...plain],
    [1, 10, 20, 30, 30, 40, 50],
    [2, 0, 0, 0, 0, 0, 0],
    [3, 5, 10, 15, 15, 20, 25],
    [4, 0, 0, 0, 0, 0, 0],
  ]);
  const { width, height, rgb } = readPng(file);
  expect([width, height]).toEqual([2, 5]);
  const row = (y: number) => [...rgb.subarray(y * 6, y * 6 + 6)];
  for (const y of [0, 1, 2, 3, 4]) expect(row(y), `row ${y}`).toEqual(plain);
  expect(() => readPng(png(1, [[0, 1, 2, 3]], 3))).toThrow("three colours");
});

test("the boulevard's textures fit the game: short names, sides in steps of 16, few enough colours", () => {
  for (const { name, width, height, at } of streetPictures()) {
    expect(name.length, name).toBeLessThanOrEqual(15);
    expect([width % 16, height % 16], name).toEqual([0, 0]);
    expect(Math.max(width, height), name).toBeLessThanOrEqual(256);
    const colours = new Set<string>();
    let clear = 0;
    for (let i = 0; i < width * height; i++) {
      const colour = at(i % width, Math.floor(i / width));
      if (colour) colours.add(colour.join());
      else clear++;
    }
    expect(colours.size, name).toBeLessThanOrEqual(255);
    // Only what starts with "{" is see-through in the game.
    expect(clear > 0, name).toBe(name.startsWith("{"));
  }
});

test("the boulevard names only textures there are, and says whose photographs they come from", () => {
  const own = new Set(ownPictures().map(({ name }) => name));
  const used = makeMap("td_siauliai").entities.flatMap(({ solids = [] }) => solids.flat().map((side) => side.texture));
  const missing = new Set(used.filter((name) => /^\{?TDS_/.test(name) && !own.has(name)));
  expect([...missing]).toEqual([]);
  expect(own.has(street("slab"))).toBe(true);
  const credits = readFileSync(join(FOLDER, "CREDITS.md"), "utf8");
  for (const licence of ["CC BY 2.5", "CC BY 3.0", "Public domain"]) expect(credits).toContain(licence);
  expect(credits).not.toContain("BY-SA");
  const photographed = ["cream", "ochre", "grey", "rose", "white", "amber", "slab", "brick", "stone", "grass", "tree"];
  const files = new Set(readdirSync(FOLDER));
  for (const name of photographed) {
    expect(files.has(`${name}.png`), name).toBe(true);
    expect(credits).toContain(`\`${name}\``);
  }
});
