import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { defaults, validate } from '../src/main/config.ts'
import { driverOf } from '../src/main/games.ts'
import { isGoldSrc, type SiteState } from '../src/main/site-content.ts'
import { commonSettings } from '../src/games/settings.ts'
import { allModes, GAME_IDS, type GameId, gameOfMode, GAMES, modeInfo, modeOf, withMode } from '../src/shared/games.ts'
import { GAME_MODES, type GameMode } from '../src/shared/modes.ts'
import { imageEngine } from '../src/web/seed.ts'

test('every game mode belongs to one game, with words for it', () => {
  const offered = Object.values(GAMES).flatMap(game => game.modes.map(mode => mode.id))
  assert.deepEqual(offered.toSorted(), [...GAME_MODES].toSorted())
  assert.deepEqual(allModes(), [...GAME_MODES])
  for (const mode of GAME_MODES) {
    assert.ok(gameOfMode(mode).modes.some(info => info.id === mode))
    assert.ok(modeInfo(mode).name && modeInfo(mode).text)
  }
})

test('every game has a driver and its own sections', () => {
  for (const id of GAME_IDS) {
    assert.equal(GAMES[id].id, id)
    assert.equal(typeof driverOf(id).plan, 'function')
    assert.ok(GAMES[id].sections.includes('general'), `${id} servers have a name and a port to change`)
  }
})

test('settings name their game, and those saved before there was a choice run Counter-Strike', () => {
  const { game: _game, ...old } = defaults()
  assert.equal(defaults('zombie').game, 'cs16')
  assert.equal(validate(old).game, 'cs16')
  assert.throws(() => validate({ ...old, game: 'chess' }), /Choose a game/)
})

/** What two games share has a folder there too, by their engine. */
const SHARED = ['goldsrc', 'idtech3']
const root = path.join(import.meta.dirname, '../src/games')

test('each folder under src/games is a game that is collected, with its own entry and driver', () => {
  const folders = fs
    .readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !SHARED.includes(entry.name))
    .map(entry => entry.name)
  assert.deepEqual(folders.toSorted(), [...GAME_IDS].toSorted())
  for (const id of folders) {
    for (const file of ['game.ts', 'driver.ts']) assert.ok(fs.existsSync(path.join(root, id, file)), `${id}/${file}`)
  }
})

test('code for the GoldSrc games alone is chosen by what a game is, not by which one it is not', () => {
  const nowhere = path.join(root, 'no-engine')
  const seeds = Object.fromEntries(GAME_IDS.map(id => [id, nowhere])) as Record<GameId, string>
  for (const id of GAME_IDS) {
    const goldSrc = driverOf(id).mod !== undefined
    assert.equal(isGoldSrc({ game: id } as SiteState), goldSrc, `${id}'s answers to the site`)
    assert.equal(imageEngine(id, seeds), goldSrc ? nowhere : null, `${id}'s engine in the image`)
  }
})

test('what games share takes nothing from any one of them', () => {
  const shared = ['.', ...SHARED].flatMap(folder =>
    fs
      .readdirSync(path.join(root, folder), { withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => path.join(root, folder, entry.name))
  )
  for (const file of shared) {
    const from = [...fs.readFileSync(file, 'utf8').matchAll(/from '(\.[^']+)'/g)].map(([, name]) =>
      path.relative(root, path.resolve(path.dirname(file), name ?? ''))
    )
    assert.deepEqual(
      from.filter(name => GAME_IDS.some(id => name.startsWith(id + path.sep))),
      [],
      path.relative(root, file)
    )
  }
})

test('the settings every server has are checked apart from its game, and come back without the rest', () => {
  const data = { ...defaults(), name: '  Lobby  ', map: 'arena', pool: [{ map: 'arena', minutes: 5 }] }
  assert.deepEqual(commonSettings(data, ['arena', 'yard']), {
    name: 'Lobby',
    map: 'arena',
    slots: data.slots,
    port: data.port,
    lan: false,
    listed: false,
    joinPassword: '',
    folder: '',
    rotate: false,
    pool: [{ map: 'arena', minutes: 5 }]
  })
  assert.throws(() => commonSettings(data, ['yard']), /Select a supported map/)
  assert.throws(() => commonSettings({ ...data, port: 80 }, ['arena']), /UDP port/)
  assert.throws(() => commonSettings({ ...data, listed: true }, ['arena']), /Invalid network setting/)
  assert.throws(() => commonSettings({ ...data, name: 'a; quit' }, ['arena']), /short name/)
})

test("each game's driver makes and checks its servers' settings, which name the game and one of its modes", () => {
  for (const id of GAME_IDS) {
    for (const { id: mode } of GAMES[id].modes) {
      const made = driverOf(id).defaults(mode)
      assert.equal(made.game, id)
      assert.equal(modeOf(made), mode)
      assert.deepEqual(validate(made), made, `${mode}'s defaults pass their own check unchanged`)
      assert.deepEqual(defaults(mode), made)
    }
  }
})

test('a server changes mode within its game only', () => {
  const classic = defaults('classic')
  const zombie = withMode(classic, 'zombie')
  assert.equal(modeOf(zombie), 'zombie')
  assert.equal(modeOf(classic), 'classic', 'the settings given are left as they were')
  assert.deepEqual(
    [zombie.game, zombie.name, zombie.port, zombie.slots],
    [classic.game, classic.name, classic.port, classic.slots]
  )
  assert.equal(modeOf(withMode(zombie, 'classic')), 'classic')
  assert.throws(() => withMode(classic, 'chess' as GameMode), /No game has the mode chess/)
})
