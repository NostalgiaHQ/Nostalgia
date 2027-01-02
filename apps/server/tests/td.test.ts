// Tower Defence as a mode of the server app: its files on a server, what players' games are sent, its limits and its maps.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { MODE_MAPS } from '../../../packages/protocol/src/maps.ts'
import { RULE_SETS } from '../../../packages/protocol/src/towerDefence/rules.ts'
import { catalog } from '../src/games/cs16/catalog.ts'
import { validate } from '../src/games/cs16/config.ts'
import { botsOf, modeOf, TD_PLAYERS } from '../src/games/cs16/modes.ts'
import { placeTd } from '../src/games/cs16/placeTd.ts'
import { TABLET, tdFiles, tdPrecache } from '../src/games/cs16/td.ts'
import { supported } from '../src/games/goldsrc/amxx.ts'
import { defaults } from '../src/main/config.ts'
import { modeSlots } from '../src/renderer/fleet/view.ts'
import { sectionsOf } from '../src/shared/games.ts'

const songs = tdPrecache.filter(file => file.endsWith('.mp3'))
const NATIVE = path.join(import.meta.dirname, '..', 'native')
const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-td-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  return folder
}

test('everything the plugin precaches is in the list players get before they join', () => {
  const read = (file: string) => fs.readFileSync(path.join(NATIVE, 'plugins', file), 'utf8')
  const source = ['nostalgia_td.sma', 'td_rules.inc'].map(read).join('\n')
  const named = [...source.matchAll(/"((?:models|sprites)\/[^"]+\.(?:mdl|spr)|[a-z]+\/\w+\.wav)"/g)].map(
    ([, file = '']) => (file.endsWith('.wav') ? `sound/${file}` : file)
  )
  assert.ok(named.length > 60)
  // A sound of the game's menus is in every player's game already, and is precached by nobody.
  const played = named.filter(file => !/^sound\/(buttons|common|items)\//.test(file))
  assert.deepEqual(
    [...new Set(played)].filter(file => !tdPrecache.includes(file)),
    []
  )
  assert.equal(new Set(tdPrecache).size, tdPrecache.length)
  assert.equal(catalog.find(({ id }) => id === 'nostalgia_td')?.precache, tdPrecache)
})

test(
  'the tablet, our models and the songs are in the engine folder of a Tower Defence server alone',
  { skip: !supported },
  t => {
    const [root, folder, bundle] = [temp(t), temp(t), temp(t)]
    fs.mkdirSync(path.join(folder, 'cstrike/models'), { recursive: true })
    fs.writeFileSync(path.join(folder, 'cstrike/models/v_c4.mdl'), 'hands')
    fs.mkdirSync(path.join(bundle, 'td'))
    for (const file of tdFiles) fs.copyFileSync(path.join(NATIVE, file), path.join(bundle, file))
    const there = () =>
      [TABLET, 'models/nostalgia/td_coil.mdl', 'models/nostalgia/td_crate.mdl', ...songs].map(file =>
        fs.existsSync(path.join(root, 'cstrike', file))
      )
    const td = { ...defaults('td'), folder }
    placeTd(root, td, bundle, hands => Buffer.from(`tablet of ${Buffer.from(hands).toString()}`))
    assert.deepEqual(there(), [true, true, true, true, true])
    assert.equal(fs.readFileSync(path.join(root, 'cstrike', TABLET), 'utf8'), 'tablet of hands')
    placeTd(root, { ...defaults('csdm'), folder }, bundle)
    assert.deepEqual(there(), [false, false, false, false, false])

    // A model the tablet can't be made from leaves the builder's hands empty, and the server starts.
    placeTd(root, td, bundle)
    assert.deepEqual(there(), [false, true, true, true, true])
  }
)

test('a Tower Defence server takes 16 players, runs no bots and shows no Bots section', { skip: !supported }, () => {
  const td = defaults('td')
  assert.equal(modeOf(td), 'td')
  assert.deepEqual([td.map, td.slots, modeSlots('td')], [MODE_MAPS.td[0], TD_PLAYERS, TD_PLAYERS])
  assert.equal(TD_PLAYERS, RULE_SETS.usual.players)
  assert.equal(validate({ ...td, slots: 32 }).slots, TD_PLAYERS)
  assert.equal(validate({ ...td, slots: 8 }).slots, 8)
  assert.equal(validate({ ...defaults(), slots: 32 }).slots, 32)
  const bots = { ...td.bots, enabled: true }
  assert.equal(botsOf({ ...td, bots }).enabled, false)
  assert.equal(botsOf({ ...defaults(), bots }).enabled, true)
  assert.ok(!sectionsOf(td).includes('bots'))
  assert.ok(sectionsOf(defaults()).includes('bots'))
})

test('the songs keep their own notes and come with their licence', () => {
  for (const file of tdFiles.filter(each => each.endsWith('.mp3')))
    assert.match(fs.readFileSync(path.join(NATIVE, file), 'latin1').slice(0, 400), /made with suno/)
  assert.match(fs.readFileSync(path.join(NATIVE, 'td/LICENSE.txt'), 'utf8'), /not under the licence of the code/)
})

test('the next map is announced to the play pages, which fetch it before they rejoin', () => {
  const read = (file: string) => fs.readFileSync(path.join(NATIVE, 'plugins', file), 'utf8')
  const line = '"[nostalgia-map] change %s"'
  for (const plugin of ['nostalgia_td.sma', 'nostalgia_mapchange.sma']) assert.ok(read(plugin).includes(line), plugin)
})
