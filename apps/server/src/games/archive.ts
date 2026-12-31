// The download of a game's own files from whoever gives them away: one large file with an archive in it, written to the
// disk as it comes and checked by its size and SHA-256.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import type { PinnedFile } from '../main/engine-pin.ts'
import type { Progress } from '../shared/types.ts'

export type PinnedArchive = PinnedFile & {
  /** The bytes of the script the archive comes after, as in an installer for Linux. */
  script: number
}

export type Fetching = {
  signal: AbortSignal
  progress: (value: Progress | null) => void
}

/** How often a download's progress is told, in milliseconds. */
const TOLD_EVERY = 250

/** Saves the archive inside the file at `url` as `archive`, or throws when the file isn't the `known` one. */
export async function fetchArchive(
  url: string,
  known: PinnedArchive,
  archive: string,
  { signal, progress }: Fetching
): Promise<void> {
  const response = await fetch(url, { signal })
  if (!response.ok || !response.body) throw Error(`HTTP ${response.status}`)
  const hash = createHash('sha256')
  const out = await fs.promises.open(archive, 'w')
  try {
    let done = 0
    let told = 0
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      hash.update(chunk)
      const script = Math.min(Math.max(known.script - done, 0), chunk.length)
      if (script < chunk.length) await out.writeFile(chunk.subarray(script))
      done += chunk.length
      if (done > known.size) break
      if (Date.now() - told >= TOLD_EVERY) {
        told = Date.now()
        progress({ stage: 'downloading', done, total: known.size })
      }
    }
    if (done !== known.size || hash.digest('hex') !== known.sha256) throw Error('download verification failed')
  } finally {
    await out.close()
  }
}
