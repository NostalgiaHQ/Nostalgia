// The packs an id Tech 3 game's players get (src/games/idtech3/packs.ts), from the folders its game names. The files a
// Quake III Arena server lists and sends are in quake3-play.test.ts.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { listPacks, sentPack } from '../src/games/idtech3/packs.ts'

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

/** A new game folder called `game` with these packs, by what each holds. */
function folder(packs: Record<string, string>, game = 'main'): string {
  const made = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-packs-')), game)
  fs.mkdirSync(made)
  for (const [name, text] of Object.entries(packs)) fs.writeFileSync(path.join(made, name), text)
  return made
}

test('the packs are those of every folder the server reads, each from the first that has it', async () => {
  const first = folder({ 'b.pk3': 'ours' })
  const second = folder({ 'a.pk3': 'theirs', 'b.pk3': 'older', 'notes.txt': 'no pack' })
  const where = { base: 'main', folders: [first, path.join(first, 'missing'), second] }
  assert.deepEqual(await listPacks(where), {
    base: 'main',
    packs: [
      { name: 'a.pk3', size: 6, tag: sha256('theirs') },
      { name: 'b.pk3', size: 4, tag: sha256('ours') }
    ]
  })
  assert.deepEqual(await sentPack(where, 'b.pk3'), { file: path.join(first, 'b.pk3'), size: 4, tag: sha256('ours') })
  assert.equal(await sentPack(where, 'c.pk3'), undefined)
  assert.equal(await sentPack(where, 'notes.txt'), undefined)
})

test("a pack from another folder than the game's own says which, so players keep it in the same one", async () => {
  const where = {
    base: 'main',
    folders: [folder({ 'code.pk3': 'ours', 'b.pk3': 'first' }, 'mod'), folder({ 'a.pk3': 'theirs', 'b.pk3': 'second' })]
  }
  assert.deepEqual(await listPacks(where), {
    base: 'main',
    packs: [
      { name: 'a.pk3', size: 6, tag: sha256('theirs') },
      { name: 'b.pk3', size: 5, tag: sha256('first'), folder: 'mod' },
      { name: 'code.pk3', size: 4, tag: sha256('ours'), folder: 'mod' }
    ]
  })
  assert.equal((await sentPack(where, 'b.pk3'))?.tag, sha256('first'), 'the one that is listed is the one sent')
})

test('a game says which packs players bring: by name or by what they hold', async () => {
  const sold = folder({ 'a.pk3': 'sold', 'b.pk3': 'free', 'copy.pk3': 'sold' })
  const where = {
    base: 'main',
    folders: [sold],
    own: (name: string, tag: string) => name === 'a.pk3' || tag === sha256('sold')
  }
  assert.deepEqual(
    (await listPacks(where)).packs.map(({ name, own }) => [name, own]),
    [
      ['a.pk3', true],
      ['b.pk3', undefined],
      ['copy.pk3', true]
    ]
  )
  assert.equal(await sentPack(where, 'a.pk3'), undefined)
  assert.equal(await sentPack(where, 'copy.pk3'), undefined)
  assert.ok(await sentPack(where, 'b.pk3'))
})
