import { describe, expect, it } from "vitest";
import { REPAINTS, repaints } from "./repaint";

/** A WAD with one 16 x 16 texture whose texels each have a colour of their own: (index, 1, 2). */
function wallWad(name: string): Uint8Array {
  const mips = [256, 64, 16, 4];
  const lump = new Uint8Array(40 + 340 + 2 + 768);
  const view = new DataView(lump.buffer);
  view.setUint32(16, 16, true);
  view.setUint32(20, 16, true);
  let at = 40;
  mips.forEach((size, i) => {
    view.setUint32(24 + i * 4, at, true);
    at += size;
  });
  for (let i = 0; i < 256; i++) {
    lump[40 + i] = i;
    lump.set([i, 1, 2], at + 2 + i * 3);
  }
  const wad = new Uint8Array(12 + lump.length + 32);
  const entry = new DataView(wad.buffer);
  wad.set(new TextEncoder().encode("WAD3"));
  entry.setInt32(4, 1, true);
  entry.setInt32(8, 12 + lump.length, true);
  wad.set(lump, 12);
  const row = 12 + lump.length;
  entry.setInt32(row, 12, true);
  entry.setInt32(row + 4, lump.length, true);
  entry.setInt32(row + 8, lump.length, true);
  entry.setUint8(row + 12, 0x43);
  wad.set(new TextEncoder().encode(name), row + 16);
  return wad;
}

describe("the walls an advertisement was painted on", () => {
  it("makes both halves of de_dust2's banner plain wall, from the player's own WAD", () => {
    const files = repaints("cstrike/cs_dust.wad", wallWad("-0cssandwall"));
    expect(files.map(({ path }) => path)).toEqual([
      "cstrike/materials/common/cssandwallgh1a.tga",
      "cstrike/materials/common/cssandwallgh1b.tga",
    ]);
    for (const { data } of files) {
      const view = new DataView(data.buffer);
      expect([data[2], view.getUint16(12, true), view.getUint16(14, true), data[16], data[17]]).toEqual([
        2, 256, 96, 24, 0x20,
      ]);
      expect(data.length).toBe(18 + 256 * 96 * 3);
      // Blue, green, red; the wall repeats every 16 texels across and down.
      const texel = (x: number, y: number) => [...data.subarray(18 + (y * 256 + x) * 3, 21 + (y * 256 + x) * 3)];
      expect(texel(3, 2)).toEqual([2, 1, 35]);
      expect(texel(16 + 3, 32 + 2)).toEqual([2, 1, 35]);
    }
  });

  it("finds the WAD whatever its letters' case and game folder", () => {
    expect(repaints("valve/CS_DUST.wad", wallWad("-0CSSANDWALL"))[0]?.path).toBe(
      "valve/materials/common/cssandwallgh1a.tga",
    );
  });

  it("leaves the map as it was made when the wall isn't there or can't be read", () => {
    expect(repaints("cstrike/cs_dust.wad", wallWad("sandroad"))).toEqual([]);
    expect(repaints("cstrike/cs_dust.wad", new Uint8Array(4))).toEqual([]);
    expect(repaints("cstrike/cs_office.wad", wallWad("-0cssandwall"))).toEqual([]);
    expect(repaints("cstrike/maps/de_dust2.bsp", new Uint8Array(4))).toEqual([]);
  });

  it("names textures as the engine looks for them, in lower case", () => {
    for (const { texture, wall, wad } of REPAINTS)
      for (const name of [texture, wall, wad]) expect(name).toBe(name.toLowerCase());
  });
});
