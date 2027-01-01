import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readTarga } from "./images";
import { readPack } from "./pk3";
import { readShaders } from "./shaders";

/** A pack with these files, each packed or stored as it is. */
function pack(files: { name: string; text: string; packed: boolean }[]): Uint8Array {
  const [bodies, entries]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const { name, text, packed } of files) {
    const data = packed ? deflateRawSync(Buffer.from(text)) : Buffer.from(text);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(packed ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    bodies.push(local, Buffer.from(name), data);
    entries.push(entry, Buffer.from(name));
    at += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...bodies, ...entries, end]);
}

describe("a pack", () => {
  it("gives its files by name in any case, packed or not, and no folders", () => {
    const files = readPack(
      pack([
        { name: "maps/", text: "", packed: false },
        { name: "maps/Q3DM1.bsp", text: "a map a map a map", packed: true },
        { name: "readme.txt", text: "hello", packed: false },
      ]),
    );
    expect([...files.keys()]).toEqual(["maps/q3dm1.bsp", "readme.txt"]);
    expect([...files.values()].map((read) => new TextDecoder().decode(read()))).toEqual(["a map a map a map", "hello"]);
  });

  it("is refused when it is something else", () => {
    expect(() => readPack(new Uint8Array(100))).toThrow("not a pack");
  });
});

describe("a shader script", () => {
  const shaders = readShaders(`
    // walls
    textures/Base/shiny
    {
      qer_editorimage textures/base/editor.tga
      { map $lightmap }
      {
        map textures/effects/shine.tga
        blendFunc add
      }
      {
        map textures/base/wall.tga
      }
    }
    textures/base/fence { { clampmap textures/base/fence.tga
      alphaFunc GE128 } }
    textures/sfx/beam { { map textures/sfx/beam.tga
      blendfunc gl_one gl_one } }
    textures/liquids/pool
    {
      surfaceparm water
      { animmap 2 textures/liquids/a.tga textures/liquids/b.tga
        blendfunc blend }
    }
    textures/base/plain
    {
      surfaceparm nomarks
    }
  `);

  it("says which image a wall is painted with, not its shine", () => {
    expect(shaders.get("textures/base/shiny")).toEqual({ image: "textures/base/wall.tga", faint: false, holes: false });
    expect(shaders.get("textures/base/plain")?.image).toBeNull();
  });

  it("tells fences and things made of light apart from walls, and keeps water", () => {
    expect(shaders.get("textures/base/fence")?.holes).toBe(true);
    expect(shaders.get("textures/sfx/beam")?.faint).toBe(true);
    expect(shaders.get("textures/liquids/pool")).toEqual({
      image: "textures/liquids/a.tga",
      faint: false,
      holes: false,
    });
  });
});

describe("a Targa picture", () => {
  const head = (kind: number, bits: number, flags = 0) => [
    0,
    0,
    kind,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    2,
    0,
    2,
    0,
    bits,
    flags,
  ];
  const [red, green] = [
    [0, 0, 255],
    [0, 255, 0],
  ] as const;

  it("is read from the bottom up, as it is stored, or from the top where it says so", () => {
    const rows = [...red, ...red, ...green, ...green];
    const first = (flags: number) =>
      Array.from(readTarga(new Uint8Array([...head(2, 24, flags), ...rows])).pixels.subarray(0, 4));
    expect(first(0)).toEqual([0, 255, 0, 255]);
    expect(first(0x20)).toEqual([255, 0, 0, 255]);
  });

  it("may be packed in runs", () => {
    const { pixels } = readTarga(new Uint8Array([...head(10, 32, 0x20), 0x82, ...red, 9, 0, ...green, 200]));
    expect([...pixels]).toEqual([255, 0, 0, 9, 255, 0, 0, 9, 255, 0, 0, 9, 0, 255, 0, 200]);
  });
});
