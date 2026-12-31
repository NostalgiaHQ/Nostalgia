// A pack and a picture as the games have them, for tests.
import { deflateRawSync } from "node:zlib";
import type { PackFile } from "./packFiles";

/** A picture of two pixels by two: blue and green over red and white, bottom row first, as the game's are. */
export const HEAD = [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 0, 32, 8];
export const RED = [0, 0, 255, 255];
export const WHITE = [255, 255, 255, 255];
export const BLUE = [255, 0, 0, 255];
export const GREEN = [0, 255, 0, 255];
export const PLAIN = new Uint8Array([...HEAD, ...RED, ...WHITE, ...BLUE, ...GREEN]);
/** What PLAIN shows, from the top. */
export const PIXELS = [0, 0, 255, 255, 0, 255, 0, 255, 255, 0, 0, 255, 255, 255, 255, 255];

/** A pack of `files`, each packed or `stored` as it is. */
export function zip(files: Record<string, Uint8Array>, stored = false): PackFile & { bytes: Uint8Array<ArrayBuffer> } {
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
