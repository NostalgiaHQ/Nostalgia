// What a page that plays on a Wolfenstein: Enemy Territory server gets of it, at the server's own play/ and on the site: the
// server as the page shows it, and the packs a player's game needs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { defaults } from '../src/games/et/config.ts'
import { modFolder, PACK } from '../src/games/et/engine.ts'
import { type EtPlayServer, playServer, siteContent } from '../src/games/et/play.ts'
import { contentOf, type SiteState } from '../src/main/site-content.ts'
import { engineFolder, gameFolder, temp } from './et-folders.ts'

const SERVER: EtPlayServer = {
  game: 'et',
  mode: 'etobj',
  name: 'Siwa',
  map: 'oasis',
  players: 3,
  slots: 16,
  port: 27960,
  locked: false
}

test('the page may join an online server, and hears nothing of its password', () => {
  const settings = { ...defaults(), name: 'Siwa', joinPassword: 'Clan-1' }
  const state = { status: 'Online', map: 'battery', players: 3, slots: 20 } as const
  assert.deepEqual(playServer({ state, settings }), { ...SERVER, map: 'battery', slots: 20, locked: true })
  assert.deepEqual(playServer({ state: { status: 'Online' }, settings: { ...settings, joinPassword: '' } }), {
    ...SERVER,
    players: 0
  })
  for (const status of ['Offline', 'Starting', 'No response'] as const)
    assert.equal(playServer({ state: { status }, settings }), null, status)
})

test("a player's game needs the engine's pack and the game's own, each in the folder the server has it in", async () => {
  const root = engineFolder()
  const where = { folder: gameFolder(), root }
  const state: { running: EtPlayServer | null } = { running: SERVER }
  const content = siteContent({ where: () => where, running: () => state.running })
  assert.deepEqual(await content('server.json', ''), { kind: 'json', body: SERVER })
  const files = await content('files.json', '')
  assert.ok(files.kind === 'json')
  const { base, packs } = files.body as { base: string; packs: { name: string; tag: string; folder?: string }[] }
  assert.equal(base, 'etmain')
  assert.deepEqual(
    packs.map(({ name, folder }) => [folder ?? base, name]),
    [
      ['legacy', PACK],
      ['etmain', 'mp_bin.pk3'],
      ['etmain', 'pak0.pk3'],
      ['etmain', 'pak1.pk3'],
      ['etmain', 'pak2.pk3']
    ]
  )
  const tag = createHash('sha256').update(PACK).digest('hex')
  assert.equal(packs[0]?.tag, tag)
  assert.deepEqual(await content(`files/${PACK}`, `?v=${tag}&at=0`), {
    kind: 'file',
    file: path.join(modFolder(root), PACK),
    part: { start: 0, end: PACK.length }
  })
  // Nostalgia's own maps are beside the engine's pack, and go to players as it does.
  const map = path.join(modFolder(root), 'siauliai.pk3')
  fs.writeFileSync(map, 'a map')
  const more = await content('files.json', '')
  assert.ok(more.kind === 'json')
  assert.deepEqual(
    (more.body as typeof files.body & { packs: { name: string; folder?: string }[] }).packs
      .filter(({ folder }) => folder === 'legacy')
      .map(({ name }) => name),
    [PACK, 'siauliai.pk3']
  )
  fs.rmSync(map)
  // The files with the passwords are in the same folder.
  for (const name of ['nostalgia_server.cfg', 'nostalgia_password.cfg', '../nostalgia_server.cfg'])
    assert.deepEqual(await content(`files/${name}`, `?v=${tag}&at=0`), { kind: 'missing' }, name)
  state.running = null
  assert.deepEqual(await content('files.json', ''), { kind: 'missing' })
})

test('a server without the game’s files has none for players', async () => {
  const site: SiteState = {
    game: 'et',
    where: { folder: temp('empty'), root: engineFolder() },
    server: SERVER,
    joinPassword: ''
  }
  const content = contentOf(() => site)
  assert.deepEqual(await content('server.json', '', 'a'), { kind: 'json', body: SERVER })
  assert.deepEqual(await content('files.json', '', 'a'), { kind: 'missing' })
  assert.deepEqual(await content(`files/${PACK}`, '?v=1&at=0', 'a'), { kind: 'missing' })
  await content.close()
})
