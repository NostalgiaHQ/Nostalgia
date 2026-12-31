// An OpenArena server's side of the page that plays on it: the server as the page shows it, and the packs a player's game
// may need. How they are sent is every id Tech 3 game's (quake3-play.test.ts).
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { defaults } from '../src/games/openarena/config.ts'
import { CODE_PIN, COMMON_PACK, mapPack, SERVER_PACK } from '../src/games/openarena/packs-pin.ts'
import { type OpenArenaPlayServer, packFile, playFiles, playServer } from '../src/games/openarena/play.ts'
import { contentOf, type SiteState } from '../src/main/site-content.ts'

/** A game folder with three packs, and an engine folder with the game code. */
function folders(t: TestContext) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-openarena-play-'))
  t.after(() => fs.rmSync(base, { recursive: true, force: true }))
  const where = { folder: path.join(base, 'game'), root: path.join(base, 'engine') }
  const game = path.join(where.folder, 'baseoa')
  const own = path.join(where.root, 'home', 'baseoa')
  for (const folder of [game, own]) fs.mkdirSync(folder, { recursive: true })
  for (const name of [COMMON_PACK, SERVER_PACK, mapPack('oa_dm1')]) fs.writeFileSync(path.join(game, name), name)
  fs.writeFileSync(path.join(own, CODE_PIN.file), 'game code')
  return where
}

test('the page joins a server only while it is online, and learns the next map of its rotation', () => {
  const settings = {
    ...defaults('oaelim'),
    name: 'Rocket Kitchen',
    port: 27961,
    rotate: true,
    pool: ['oa_shouse', 'czest1dm'].map(map => ({ map, minutes: 15 }))
  }
  const online = { status: 'Online', map: 'oa_shouse', players: 3, slots: 6 } as const
  assert.equal(playServer({ state: { status: 'Starting' }, settings }), null)
  assert.deepEqual(playServer({ state: online, settings }), {
    game: 'openarena',
    mode: 'oaelim',
    name: 'Rocket Kitchen',
    map: 'oa_shouse',
    next: 'czest1dm',
    players: 3,
    slots: 6,
    port: 27961,
    locked: false
  })
  const next = (change: object, map = 'oa_shouse') =>
    playServer({ state: { ...online, map }, settings: { ...settings, ...change } })?.next
  assert.equal(next({}, 'czest1dm'), 'oa_shouse', 'round to the first')
  assert.equal(next({ rotate: false }), null)
  assert.equal(next({ pool: [{ map: 'oa_shouse', minutes: 15 }] }), null, 'the same map needs nothing new')
  assert.equal(playServer({ state: online, settings: { ...settings, joinPassword: 'tea' } })?.locked, true)
  assert.ok(
    !JSON.stringify(playServer({ state: online, settings: { ...settings, joinPassword: 'tea' } })).includes('tea')
  )
})

test("a player gets every pack but the server's own, whichever folder it is in", async t => {
  const where = folders(t)
  const files = await playFiles(where)
  assert.equal(files?.base, 'baseoa')
  assert.deepEqual(
    files?.packs.map(({ name }) => name),
    [COMMON_PACK, mapPack('oa_dm1'), CODE_PIN.file]
  )
  assert.equal(files?.packs[2]?.tag, createHash('sha256').update('game code').digest('hex'))
  assert.ok(await packFile(where, COMMON_PACK))
  assert.ok(await packFile(where, CODE_PIN.file))
  for (const name of [SERVER_PACK, SERVER_PACK.toUpperCase(), '../baseoa/' + COMMON_PACK])
    assert.equal(await packFile(where, name), undefined, name)
})

test('a server that plays another game now has nothing to send', async t => {
  const where = { ...folders(t), folder: '' }
  assert.equal(await playFiles(where), null)
  assert.equal(await packFile(where, CODE_PIN.file), undefined)
})

test("the site's page gets the server and its packs while players can join, and never the server's own pack", async t => {
  const server: OpenArenaPlayServer = {
    game: 'openarena',
    mode: 'oaffa',
    name: 'Rocket Kitchen',
    map: 'oa_dm1',
    next: null,
    players: 1,
    slots: 8,
    port: 27960,
    locked: true
  }
  const site: SiteState = { game: 'openarena', where: folders(t), server, joinPassword: 'tea' }
  const content = contentOf(() => site)
  t.after(() => content.close())
  assert.deepEqual(await content('server.json', '', 'a'), { kind: 'json', body: server })
  const files = await content('files.json', '', 'a')
  assert.ok(files.kind === 'json')
  const { packs } = files.body as { packs: { name: string; tag: string }[] }
  assert.deepEqual(
    packs.map(({ name }) => name),
    [COMMON_PACK, mapPack('oa_dm1'), CODE_PIN.file]
  )
  assert.deepEqual(await content(`files/${COMMON_PACK}`, `?v=${packs[0]?.tag}&at=0`, 'a'), {
    kind: 'file',
    file: path.join(site.where.folder, 'baseoa', COMMON_PACK),
    part: { start: 0, end: COMMON_PACK.length }
  })
  assert.deepEqual(await content(`files/${SERVER_PACK}`, `?v=${packs[0]?.tag}&at=0`, 'a'), { kind: 'missing' })
  site.server = null
  assert.deepEqual(await content('files.json', '', 'a'), { kind: 'missing' })
})
