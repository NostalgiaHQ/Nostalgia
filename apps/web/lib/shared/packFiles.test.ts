import { describe, expect, it } from "vitest";
import { listPack, type PackFile, readTga, unpack } from "./packFiles";
import { BLUE, GREEN, HEAD, PIXELS, PLAIN, RED, zip } from "./packFixture";

describe("the game's pictures", () => {
  it("are read the right way up and in the right colours", () => {
    expect(readTga(PLAIN)).toEqual({ width: 2, height: 2, pixels: new Uint8ClampedArray(PIXELS) });
  });

  it("are read run-length packed, too", () => {
    const head = HEAD.with(2, 10);
    const packed = new Uint8Array([...head, 0x81, ...RED, 0x01, ...BLUE, ...GREEN]);
    const read = readTga(packed);
    expect([...read!.pixels]).toEqual([0, 0, 255, 255, 0, 255, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255]);
  });

  it("are refused in any other form", () => {
    expect(readTga(new Uint8Array(4))).toBeNull();
    expect(readTga(new Uint8Array(HEAD.with(2, 1)))).toBeNull();
    expect(readTga(new Uint8Array(HEAD.with(13, 255)))).toBeNull();
  });
});

describe("a file of a pack", () => {
  it.each([false, true])("is found by its name in small letters and unpacked (stored: %s)", async (stored) => {
    const pack = zip({ "levelshots/Radar.tga": PLAIN, "maps/radar.bsp": new Uint8Array(9) }, stored);
    const entry = listPack(pack).get("levelshots/radar.tga")!;
    expect(entry.size).toBe(PLAIN.length);
    expect(await unpack(pack, entry)).toEqual(PLAIN);
    expect(await unpack(pack, entry, PLAIN.length - 1), "larger than asked for").toBeNull();
  });

  it("is in no list of what isn't a pack", () => {
    const broken: PackFile = { size: 40, read: (_at, length) => new Uint8Array(length) };
    expect(listPack(broken).size).toBe(0);
  });
});
