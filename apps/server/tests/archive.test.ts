// The download of a game's own files (src/games/archive.ts): the archive in a file, without what comes before it. What
// Quake III Arena does with one is in quake3-files.test.ts.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { fetchArchive, type PinnedArchive } from '../src/games/archive.ts'
import type { Progress } from '../src/shared/types.ts'

const FILE = '#!/bin/sh\nexit\nthe archive itself'
const SCRIPT = FILE.indexOf('the archive')
const known = (script: number): PinnedArchive => ({
  size: FILE.length,
  sha256: createHash('sha256').update(FILE).digest('hex'),
  script
})

/** Fetches `text`, served in pieces of 4 bytes, as `file` and returns what was saved and the progress told. */
async function fetched(t: TestContext, file: PinnedArchive, text = FILE, status = 200) {
  t.mock.method(globalThis, 'fetch', async () => {
    const data = new TextEncoder().encode(text)
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          for (let at = 0; at < data.length; at += 4) controller.enqueue(data.slice(at, at + 4))
          controller.close()
        }
      }),
      { status }
    )
  })
  const archive = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-archive-')), 'files.archive')
  const told: (Progress | null)[] = []
  const signal = new AbortController().signal
  await fetchArchive('https://example.com/file', file, archive, { signal, progress: value => told.push(value) })
  return { saved: fs.readFileSync(archive, 'utf8'), told }
}

test('the script before an archive is left out, wherever the pieces of the download end', async t => {
  const { saved, told } = await fetched(t, known(SCRIPT))
  assert.equal(saved, 'the archive itself')
  assert.deepEqual(told[0], { stage: 'downloading', done: 4, total: FILE.length })
})

test('a file that is an archive from its first byte is saved whole', async t => {
  assert.equal((await fetched(t, known(0))).saved, FILE)
})

test('only the known file is taken', async t => {
  for (const text of [FILE.toUpperCase(), FILE.slice(1), FILE + '.'])
    await assert.rejects(fetched(t, known(SCRIPT), text), /download verification failed/)
  await assert.rejects(fetched(t, known(SCRIPT), FILE, 503), /HTTP 503/)
})
