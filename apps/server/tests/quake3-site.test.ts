// What the site's play page gets from a listed Quake III Arena server over its direct connection.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { PART } from '../src/games/idtech3/site.ts'
import { type Quake3PlayServer, siteContent } from '../src/games/quake3/play.ts'

const SERVER: Quake3PlayServer = {
  game: 'quake3',
  mode: 'q3ffa',
  name: 'Arena',
  map: 'q3dm17',
  players: 1,
  slots: 8,
  port: 27960,
  edition: 'demo',
  ownFiles: false,
  locked: false
}

/** A server with one pack that holds `data`. */
function server(data: Buffer) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-quake3-site-'))
  const pack = path.join(folder, 'demoq3', 'pak0.pk3')
  fs.mkdirSync(path.dirname(pack))
  fs.writeFileSync(pack, data)
  const state: { running: Quake3PlayServer | null } = { running: SERVER }
  const content = siteContent({
    where: () => ({ folder, root: path.join(folder, 'engine'), edition: 'demo', playerFiles: 'server' }),
    running: () => state.running
  })
  return { content, pack, state, tag: createHash('sha256').update(data).digest('hex') }
}

test("the site's page gets the server and its packs while the server runs, and nothing else", async () => {
  const { content, state, tag } = server(Buffer.from('the demo'))
  assert.deepEqual(await content('server.json', ''), { kind: 'json', body: SERVER })
  assert.deepEqual(await content('files.json', ''), {
    kind: 'json',
    body: { base: 'demoq3', packs: [{ name: 'pak0.pk3', size: 8, tag }] }
  })
  for (const path of ['', 'index.html', 'files/', 'files/..%2Fdemoq3%2Fpak0.pk3', 'files/%', 'content/manifest.json'])
    assert.deepEqual(await content(path, `?v=${tag}&at=0`), { kind: 'missing' }, path)
  state.running = null
  for (const path of ['server.json', 'files.json', 'files/pak0.pk3'])
    assert.deepEqual(await content(path, `?v=${tag}&at=0`), { kind: 'missing' }, path)
})

test('a pack goes in parts from where the page asks, and only as the file that was listed', async () => {
  const size = PART + 5
  const { content, pack, tag } = server(Buffer.alloc(size, 1))
  const part = (search: string) => content('files/pak0.pk3', search)
  assert.deepEqual(await part(`?v=${tag}&at=0`), { kind: 'file', file: pack, part: { start: 0, end: PART } })
  assert.deepEqual(await part(`?v=${tag}&at=${PART}`), { kind: 'file', file: pack, part: { start: PART, end: size } })
  for (const search of [
    '',
    `?v=${tag}`,
    '?v=older&at=0',
    `?v=${tag}&at=${size}`,
    `?v=${tag}&at=-1`,
    `?v=${tag}&at=1e3`
  ])
    assert.deepEqual(await part(search), { kind: 'missing' }, search)
  fs.writeFileSync(pack, 'another file')
  assert.deepEqual(await part(`?v=${tag}&at=0`), { kind: 'missing' })
})

test("the site's page is told of a pack players bring themselves, and can't get it", async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-quake3-site-own-'))
  fs.mkdirSync(path.join(folder, 'baseq3'))
  fs.writeFileSync(path.join(folder, 'baseq3', 'pak0.pk3'), 'the full game')
  const tag = createHash('sha256').update('the full game').digest('hex')
  const source: { playerFiles: 'own' | 'server' } = { playerFiles: 'own' }
  const content = siteContent({
    where: () => ({ folder, root: path.join(folder, 'engine'), edition: 'full', ...source }),
    running: () => ({ ...SERVER, edition: 'full', ownFiles: true })
  })
  assert.deepEqual(await content('files.json', ''), {
    kind: 'json',
    body: { base: 'baseq3', packs: [{ name: 'pak0.pk3', size: 13, tag, own: true }] }
  })
  assert.deepEqual(await content('files/pak0.pk3', `?v=${tag}&at=0`), { kind: 'missing' })
  source.playerFiles = 'server'
  assert.equal((await content('files/pak0.pk3', `?v=${tag}&at=0`)).kind, 'file', 'a saved change counts at once')
})
