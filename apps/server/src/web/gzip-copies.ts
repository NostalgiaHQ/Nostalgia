// Writes the compressed copies static-files.ts sends, once, as a page is built: a small host then compresses nothing.
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { GZIPPED } from './static-files.ts'

/** What compresses well. Pictures and fonts are compressed already, and only developers' tools ask for source maps. */
const TEXT = /\.(html|js|css|svg|txt|json|webmanifest|wasm)$/
/** A smaller file fits in one packet either way. */
const LEAST = 1024

/** Writes a compressed copy beside each file in `dir` and its folders that gets smaller by it. */
export function writeGzipCopies(dir: string): void {
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !TEXT.test(entry.name)) continue
    const file = path.join(entry.parentPath, entry.name)
    const data = fs.readFileSync(file)
    if (data.length < LEAST) continue
    const small = gzipSync(data, { level: 9 })
    if (small.length < data.length * 0.9) fs.writeFileSync(file + GZIPPED, small)
  }
}
