// What the desktop app keeps of its servers: each game's folder (src/main/game-folders.ts), the server its window shows
// (src/renderer/server-target.ts), and the one it opens on (src/renderer/desktop/last-server.ts).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { CHOSEN_GAMES, createGameFolders, FOLDERS_FILE, volumeFolder } from '../src/main/game-folders.ts'
import { lastServer } from '../src/renderer/desktop/last-server.ts'
import { filesOf, GAME_IDS } from '../src/shared/games.ts'
import { createTarget, Superseded } from '../src/renderer/server-target.ts'

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-desktop-'))

test('Counter-Strike reads the folder its host chose, and the games any host can download one of the app’s own', () => {
  const data = temp()
  const folders = createGameFolders(data)
  assert.equal(folders.of('cs16'), '')
  for (const game of ['quake3', 'et'] as const) assert.equal(folders.of(game), path.join(data, game))
  folders.keep('cs16', '/games/hl')
  assert.equal(folders.of('cs16'), '/games/hl')
  assert.equal(createGameFolders(data, os.tmpdir()).of('cs16'), '/games/hl', 'also at the next start')
})

test('the folder of the app’s only server from before counts for all, also once that server is deleted', () => {
  const data = temp()
  fs.writeFileSync(path.join(data, 'server.json'), JSON.stringify({ folder: '/games/old' }))
  assert.equal(createGameFolders(data).of('cs16'), '/games/old')
  fs.rmSync(path.join(data, 'server.json'))
  assert.equal(createGameFolders(data).of('cs16'), '/games/old')
})

test('a folder found without asking is used while none was chosen, and broken notes count as none', () => {
  const data = temp()
  const found = temp()
  fs.writeFileSync(path.join(data, FOLDERS_FILE), '{"cs16": 7')
  assert.equal(createGameFolders(data, found).of('cs16'), found)
  assert.equal(createGameFolders(data, path.join(found, 'gone')).of('cs16'), '')
})

test('the window hears its own server alone, and an answer about the last one says nothing', async () => {
  const target = createTarget()
  const heard: unknown[] = []
  target.listening.onState(state => heard.push(state.status))
  await assert.rejects(
    target.call(async () => 1),
    /No server is chosen/
  )
  target.point(1)
  target.news(1, 'state', { status: 'Online' })
  target.news(2, 'state', { status: 'Failed' })
  assert.deepEqual(heard, ['Online'])
  assert.equal(await target.call(async id => id), 1)
  const slow = target.call(() => new Promise(() => {}))
  target.point(2)
  await assert.rejects(slow, Superseded)
  target.news(1, 'state', { status: 'Offline' })
  target.news(2, 'state', { status: 'Starting' })
  assert.deepEqual(heard, ['Online', 'Starting'])
})

test('the window opens on the server it showed last, or the first once that is gone', () => {
  const kept = (value: string | null) => ({ getItem: () => value })
  const servers = [{ id: 1 }, { id: 4 }]
  assert.equal(lastServer(servers, kept('4')), 4)
  for (const none of [null, '9', 'x']) assert.equal(lastServer(servers, kept(none)), 1)
  assert.equal(lastServer([], kept('4')), undefined)
})

test("no game's folder holds another's, unless its files come with that one's", () => {
  assert.equal(volumeFolder('/data', 'cs16'), path.join('/data', 'game'))
  assert.equal(volumeFolder('/data', 'hldm'), path.join('/data', 'game'))
  for (const game of ['dod', 'et'] as const) assert.equal(volumeFolder('/data', game), path.join('/data', game))
  const owners = GAME_IDS.filter(game => filesOf(game) === game)
  const folders = owners.map(game => volumeFolder('/data', game) + path.sep)
  for (const folder of folders) assert.equal(folders.filter(other => other.startsWith(folder)).length, 1, folder)
})

test("the desktop's host chooses the folder of each game on Counter-Strike's engine", () => {
  assert.deepEqual(CHOSEN_GAMES, ['cs16', 'hldm', 'dod'])
})
