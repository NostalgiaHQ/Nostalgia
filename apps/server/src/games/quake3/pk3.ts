// Writes a pk3, the zip archive Quake III Arena reads its files from. The same files always give the same bytes (on
// one version of Node), so a pack that hasn't changed is never written again and players' copies of it stay good.
import zlib from 'node:zlib'

export type Pk3Entry = {
  /** The file's path in the pack, with `/` between its parts. */
  name: string
  data: Uint8Array
}

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const END = 0x06054b50
/** The zip version that reads deflated files. */
const VERSION = 20
const DEFLATED = 8
/** 1 January 1980, the first day a zip can name: the files' own dates would change the bytes. */
const DATE = 0x21

/** The fields a file's two headers share, from the version to read it with to the lengths of its name and extra. */
function fields(name: Buffer, crc: number, packed: number, size: number): Buffer {
  const out = Buffer.alloc(26)
  out.writeUInt16LE(VERSION, 0)
  out.writeUInt16LE(DEFLATED, 4)
  out.writeUInt16LE(DATE, 8)
  out.writeUInt32LE(crc, 10)
  out.writeUInt32LE(packed, 14)
  out.writeUInt32LE(size, 18)
  out.writeUInt16LE(name.length, 22)
  return out
}

/** A pk3 of `entries`, in the order of their names. */
export function pk3(entries: readonly Pk3Entry[]): Buffer {
  const files: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const { name, data } of entries.toSorted((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const packed = zlib.deflateRawSync(data, { level: 9 })
    const path = Buffer.from(name, 'utf8')
    const shared = fields(path, zlib.crc32(data), packed.length, data.length)
    const local = Buffer.alloc(4)
    local.writeUInt32LE(LOCAL)
    // Made by the same version; then no comment, disk 0, no attributes, and where the file's own header is.
    const central = Buffer.alloc(6)
    central.writeUInt32LE(CENTRAL)
    central.writeUInt16LE(VERSION, 4)
    const place = Buffer.alloc(14)
    place.writeUInt32LE(offset, 10)
    files.push(local, shared, path, packed)
    directory.push(central, shared, place, path)
    offset += 4 + shared.length + path.length + packed.length
  }
  const listed = Buffer.concat(directory)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(END)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(listed.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, listed, end])
}
