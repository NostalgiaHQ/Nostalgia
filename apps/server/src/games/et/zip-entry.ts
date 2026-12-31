// Reads one file out of a zip archive as a stream, by the list at the archive's end: Splash Damage gives Enemy Territory
// away in one, and the system's tar reads no zip on Linux, where the Docker image has no unzip either. It reads what that
// archive has: files stored or deflated, below 4 GB, with no password. It doesn't check the file's CRC: the archive is
// known by its SHA-256 before it is opened here, and what comes out of it by its own (download.ts).
import fs from 'node:fs'
import { pipeline, type Readable } from 'node:stream'
import zlib from 'node:zlib'

const LOCAL = 0x04034b50
const LISTED = 0x02014b50
/** The record at the very end, with only a comment after it. */
const END = Buffer.from('PK\x05\x06', 'latin1')
const END_LENGTH = 22
const MOST_COMMENT = 0xffff
const STORED = 0
const DEFLATED = 8

type Entry = { name: string; encrypted: boolean; method: number; packed: number; at: number }

const broken = (): Error => Error('The zip archive is damaged.')

async function read(file: fs.promises.FileHandle, at: number, length: number): Promise<Buffer> {
  const { buffer, bytesRead } = await file.read(Buffer.alloc(length), 0, length, at)
  if (bytesRead !== length) throw broken()
  return buffer
}

/** The files in the archive, as its list has them. */
async function entries(file: fs.promises.FileHandle): Promise<Entry[]> {
  const { size } = await file.stat()
  const length = Math.min(size, END_LENGTH + MOST_COMMENT)
  const tail = await read(file, size - length, length)
  const end = tail.lastIndexOf(END)
  if (end < 0 || end + END_LENGTH > length) throw broken()
  const listed = tail.readUInt32LE(end + 12)
  const from = tail.readUInt32LE(end + 16)
  if (from + listed > size) throw broken()
  const list = await read(file, from, listed)
  const found: Entry[] = []
  for (let at = 0; at < list.length;) {
    if (at + 46 > list.length || list.readUInt32LE(at) !== LISTED) throw broken()
    const nameEnd = at + 46 + list.readUInt16LE(at + 28)
    found.push({
      name: list.toString('utf8', at + 46, nameEnd),
      encrypted: (list.readUInt16LE(at + 8) & 1) === 1,
      method: list.readUInt16LE(at + 10),
      packed: list.readUInt32LE(at + 20),
      at: list.readUInt32LE(at + 42)
    })
    at = nameEnd + list.readUInt16LE(at + 30) + list.readUInt16LE(at + 32)
  }
  return found
}

/**
 * The contents of the one file in the archive at `zip` whose name `wanted` picks. Fails when it picks none, or more than
 * one. A file that can't be unpacked to its end breaks the stream.
 */
export async function openEntry(zip: string, wanted: (name: string) => boolean): Promise<Readable> {
  const file = await fs.promises.open(zip)
  try {
    const [entry, ...others] = (await entries(file)).filter(({ name }) => wanted(name))
    if (!entry || others.length) throw Error('The zip archive has other files in it than expected.')
    const { encrypted, method, packed } = entry
    if (encrypted || (method !== STORED && method !== DEFLATED))
      throw Error(`${entry.name} is packed in a way that can't be read.`)
    // The file's own header repeats its name, and may have more after it than the list says.
    const header = await read(file, entry.at, 30)
    if (header.readUInt32LE(0) !== LOCAL) throw broken()
    const start = entry.at + 30 + header.readUInt16LE(26) + header.readUInt16LE(28)
    const source = fs.createReadStream(zip, { start, end: start + packed - 1 })
    if (method === STORED) return source
    // Whoever reads the stream learns of either's failure from it.
    return pipeline(source, zlib.createInflateRaw(), () => {})
  } finally {
    await file.close()
  }
}
