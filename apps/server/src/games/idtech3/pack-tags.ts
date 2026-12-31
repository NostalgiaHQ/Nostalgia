// What a pack holds, as the SHA-256 players' games know it by. A browser keeps one copy of a pack for every server that
// has it, and checks what a server sends against it. Reading a game's largest pack takes a second, so each file is read
// once, until it changes.
import { createHash } from 'node:crypto'
import fs from 'node:fs'

type Read = { size: number; mtimeMs: number; tag: Promise<string> }
const read = new Map<string, Read>()

/** The SHA-256 of the file at `file`, read now. */
export async function fileSha256(file: string): Promise<string> {
  const hash = createHash('sha256')
  // In small pieces: players' packets pass through this process too, between two of them.
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 256 * 1024 })) hash.update(chunk as Buffer)
  return hash.digest('hex')
}

/** The SHA-256 of the pack at `file`, whose size and time `stat` has. */
export function packTag(file: string, { size, mtimeMs }: Pick<fs.Stats, 'size' | 'mtimeMs'>): Promise<string> {
  const known = read.get(file)
  if (known?.size === size && known.mtimeMs === mtimeMs) return known.tag
  const tag = fileSha256(file)
  read.set(file, { size, mtimeMs, tag })
  // A file that couldn't be read is tried again when it is next asked for.
  tag.catch(() => {
    if (read.get(file)?.tag === tag) read.delete(file)
  })
  return tag
}
