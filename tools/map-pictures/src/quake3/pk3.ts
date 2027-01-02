// The files in an id Tech 3 game's packs (.pk3, which are zip files), by name, as the game finds them: in any case, and
// in the last pack that has one.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";

const END = 0x06054b50;
const ENTRY = 0x02014b50;
const DEFLATED = 8;

/** A pack's files: each read only when asked for. */
export function readPack(pack: Uint8Array): Map<string, () => Uint8Array> {
  const buf = Buffer.from(pack.buffer, pack.byteOffset, pack.byteLength);
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== END) end--;
  if (end < 0) throw new Error("not a pack");
  const files = new Map<string, () => Uint8Array>();
  let at = buf.readUInt32LE(end + 16);
  for (let left = buf.readUInt16LE(end + 10); left > 0 && buf.readUInt32LE(at) === ENTRY; left--) {
    const [method, size, local] = [buf.readUInt16LE(at + 10), buf.readUInt32LE(at + 20), buf.readUInt32LE(at + 42)];
    const nameEnd = at + 46 + buf.readUInt16LE(at + 28);
    const name = buf.toString("latin1", at + 46, nameEnd).toLowerCase();
    at = nameEnd + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    if (name.endsWith("/")) continue;
    files.set(name, () => {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const bytes = buf.subarray(start, start + size);
      return method === DEFLATED ? inflateRawSync(bytes) : bytes;
    });
  }
  return files;
}

export type GameFiles = { names: string[]; read: (name: string) => Uint8Array | undefined };

/** Every pack in a folder, the last by name first asked. */
export function openPacks(folder: string): GameFiles {
  const packs = readdirSync(folder)
    .filter((name) => name.toLowerCase().endsWith(".pk3"))
    .sort();
  const files = new Map(packs.flatMap((name) => [...readPack(readFileSync(join(folder, name)))]));
  return { names: [...files.keys()], read: (name) => files.get(name.toLowerCase())?.() };
}
