import { deflateRawSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { listPack, openPortraits, type PackFile, portraitPath, readTga } from "./portraits";

/** A picture of two pixels by two: blue and green over red and white, bottom row first, as the game's are. */
const HEAD = [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0, 32, 8];
const RED = [0, 0, 255, 255];
const WHITE = [255, 255, 255, 255];
const BLUE = [255, 0, 0, 255];
const GREEN = [0, 255, 0, 255];
const PLAIN = new Uint8Array([...HEAD, ...RED, ...WHITE, ...BLUE, ...GREEN]);
const PIXELS = [0, 0, 255, 255, 0, 255, 0, 255, 255, 0, 0, 255, 255, 255, 255, 255];

function zip(files: Record<string, Uint8Array>, stored = false): PackFile & { bytes: Uint8Array<ArrayBuffer> } {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const [name, data] of Object.entries(files)) {
    const packed = stored ? Buffer.from(data) : deflateRawSync(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    // The extra part may be longer here than in the list.
    local.writeUInt16LE(4, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(stored ? 0 : 8, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    const file = Buffer.concat([local, Buffer.from(name), Buffer.alloc(4), packed]);
    parts.push(file);
    list.push(entry, Buffer.from(name));
    at += file.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  const bytes = new Uint8Array(Buffer.concat([...parts, directory, end, Buffer.from("a note")]));
  return { bytes, size: bytes.length, read: (from, length) => bytes.slice(from, from + length) };
}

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

describe("faces", () => {
  it("have a path for a plain name only", () => {
    expect(portraitPath("sarge")).toBe("models/players/sarge/icon_default.tga");
    expect(portraitPath("sarge/krusade")).toBe("models/players/sarge/icon_krusade.tga");
    expect(portraitPath("../../x")).toBeNull();
    expect(portraitPath("*james")).toBeNull();
  });

  it.each([false, true])("come from the last pack that has them, once (stored: %s)", async (stored) => {
    const name = "models/players/Sarge/icon_default.tga";
    const first = zip(
      { [name]: new Uint8Array(HEAD.with(2, 1)), "models/players/visor/icon_default.tga": PLAIN },
      stored,
    );
    const last = zip({ [name]: PLAIN }, stored);
    const show = vi.fn(async () => "blob:face");
    const faces = openPortraits([first, last], show);
    expect(await faces("sarge")).toBe("blob:face");
    expect(await faces("sarge")).toBe("blob:face");
    expect(show).toHaveBeenCalledTimes(1);
    expect(await faces("visor")).toBe("blob:face");
    expect(await faces("nobody")).toBeNull();
  });

  it("are missing from what isn't a pack, without an error", async () => {
    const broken: PackFile = { size: 40, read: (_at, length) => new Uint8Array(length) };
    expect(listPack(broken).size).toBe(0);
    expect(await openPortraits([broken], async () => "x")("sarge")).toBeNull();
  });
});
