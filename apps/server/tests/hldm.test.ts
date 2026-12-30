// Half-Life Deathmatch's servers: their settings, what starts them, and what they are told while they run.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { prepare, required } from '../src/games/hldm/amxx.ts'
import { botCommands, botConfig, botsAvailable } from '../src/games/hldm/bots.ts'
import { defaults, validate } from '../src/games/hldm/config.ts'
import { checkData, hasGameData, mapsIn } from '../src/games/hldm/game-folder.ts'
import { hldm } from '../src/games/hldm/game.ts'
import { plan, refreshConfig } from '../src/games/hldm/launch.ts'
import { cycleFile } from '../src/games/goldsrc/map-cycle.ts'
import { BUNDLE_FOLDER, hasLibrary, installLibrary, libraryName } from '../src/games/hldm/library.ts'
import { ALL_MAPS, CLASSIC_MAPS, FLAG_MAPS } from '../src/games/hldm/maps.ts'
import { formatLimit, limitLabel, pluginCvars, ruleCvars, ruleUnused, stepLimit } from '../src/games/hldm/options.ts'
import { catalog } from '../src/games/hldm/plugins.ts'
import {
  begin,
  changeMap,
  commands,
  configure,
  heard,
  type HldmRun,
  mapChanged,
  online,
  rotate
} from '../src/games/hldm/run.ts'
import type { HldmSettings } from '../src/games/hldm/settings.ts'
import { supported } from '../src/games/goldsrc/amxx.ts'
import { defaultBots, names } from '../src/games/bots.ts'
import { library as libraryFile } from '../src/games/goldsrc/libraries.ts'
import type { BotSettings } from '../src/games/bots.ts'
import { parseInfo } from '../src/games/goldsrc/query.ts'
import { WARNING } from '../src/games/rotation.ts'
import { consoleKind } from '../src/main/console.ts'
import { createGameFolders } from '../src/main/game-folders.ts'
import type { AdvertStore } from '../src/main/advert-store.ts'
import { advertSprite, halfLifeSpots, spriteName } from '../src/main/advert.ts'
import { build } from '../src/main/runtime.ts'
import { filesOf, gameOfMode, withMode } from '../src/shared/games.ts'
import { writeSprite } from '../src/shared/sprite.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-hldm-${name}-`))

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/** Writes what AMX Mod X needs into a bundle: files that say their own names, but for the advertisement's. */
function fillBundle(bundle: string): void {
  for (const file of required()) write(path.join(bundle, file), file)
  const palette = new Uint8Array(768)
  const sprite = writeSprite({ width: 8, height: 4, frames: [new Uint8Array(32)], palette })
  fs.writeFileSync(path.join(bundle, advertSprite), sprite)
  write(path.join(bundle, halfLifeSpots), '[crossfire]\n1 2 3 0 90 0 256 128 90\n[undertow]\n4 5 6 0 0 0 128 64 80\n')
}

/** A copy of Half-Life with these maps. */
function gameFolder(maps: readonly string[] = CLASSIC_MAPS): string {
  const folder = temp('game')
  for (const file of ['gfx.wad', 'liblist.gam', ...maps.map(map => `maps/${map}.bsp`)])
    write(path.join(folder, 'valve', file))
  return folder
}

const library = libraryName() ?? ''
const settings = (extra: Partial<HldmSettings> = {}): HldmSettings => ({ ...defaults('hlffa'), ...extra })

const playing = (extra: Partial<BotSettings> = {}): BotSettings => ({ ...defaultBots(), enabled: true, ...extra })

/** A running server and the lines its console was sent. */
function running(extra: Partial<HldmSettings> = {}): { run: HldmRun; sent: string[] } {
  const sent: string[] = []
  const run: HldmRun = {
    settings: settings({ folder: gameFolder(), ...extra }),
    notes: begin(),
    map: 'crossfire',
    link: { send: line => void sent.push(line) }
  }
  return { run, sent }
}

test('a new server of each mode passes its own check unchanged', () => {
  for (const { id } of hldm.modes) {
    const made = defaults(id)
    assert.equal(gameOfMode(id).id, 'hldm')
    assert.equal(made.mode, id)
    assert.deepEqual(validate(made), made)
  }
})

test('settings are checked: the mode, the maps, the limits and the switches', () => {
  assert.throws(() => validate({ ...settings(), mode: 'classic' }), /Half-Life Deathmatch's modes/)
  assert.throws(() => validate({ ...settings(), map: 'de_dust2' }), /supported map/)
  const { rules } = settings()
  assert.throws(() => validate({ ...settings(), rules: { ...rules, frags: -1 } }), /frag limit from 0 to 999/)
  assert.throws(() => validate({ ...settings(), rules: { ...rules, minutes: 1.5 } }), /time limit from 0 to 180/)
  assert.throws(() => validate({ ...settings(), rules: { ...rules, flashlight: '1; quit' } }), /flashlight on or off/)
  assert.deepEqual(validate({ ...settings(), rules: undefined }).rules, rules, 'missing rules are the mode’s own')
  assert.equal(withMode(settings(), 'hltdm').game, 'hldm')
  assert.throws(() => withMode(settings(), 'q3tdm'), /Half-Life Deathmatch's modes/)
})

test('a server that changes mode gets its limits, but keeps one the host chose', () => {
  const chosen = settings({ rules: { ...defaults('hlffa').rules, minutes: 45 } })
  assert.partialDeepStrictEqual(withMode(chosen, 'hllms'), { mode: 'hllms', rules: { frags: 10, minutes: 45 } })
  assert.partialDeepStrictEqual(withMode(withMode(settings(), 'hllms'), 'hlffa'), { rules: { frags: 30, minutes: 15 } })
})

test('Capture the Flag plays only on maps with places for flags, and a server that changes to it moves there', () => {
  const maps = (made: HldmSettings) => [made.map, ...made.pool.map(entry => entry.map)]
  assert.deepEqual(maps(defaults('hlctf')), ['boot_camp', ...FLAG_MAPS])
  const rotating = settings({ rotate: true })
  assert.deepEqual(
    maps(validate({ ...withMode(rotating, 'hlctf') }) as HldmSettings),
    ['boot_camp', 'stalkyard', 'boot_camp'],
    'a rotation keeps its maps with flags'
  )
  const there = settings({ map: 'datacore', pool: [] })
  assert.deepEqual(maps(validate({ ...withMode(there, 'hlctf') }) as HldmSettings), ['datacore'])
  assert.deepEqual(hldm.mapGroups(mapsIn('', 'hlctf')), [{ label: 'Half-Life', maps: [...FLAG_MAPS] }])
  assert.throws(() => changeMap(running({ mode: 'hlctf' }).run, 'crossfire'), /a map this server offers/)
})

test("Capture the Flag's limit is its plugin's: the game would end the match by a team's kills", () => {
  const { rules } = defaults('hlctf')
  // serverinfo is for our HUD, and sets the game's own limit too, so that is taken away after it, in the same line.
  const limits = ruleCvars(rules, 'hlctf').filter(line => line.includes('mp_fraglimit'))
  assert.deepEqual(limits, ['serverinfo mp_fraglimit 10; mp_fraglimit 0'])
  assert.deepEqual(pluginCvars(rules, 'hlctf'), ['nostalgia_capture_limit 10'])
  assert.deepEqual(pluginCvars(rules, 'hltdm'), [])
  const { run } = running({ mode: 'hlctf', rules })
  assert.deepEqual(configure(run, { ...run.settings, rules: { ...rules, frags: 5 } }, false), [
    'serverinfo mp_fraglimit 5; mp_fraglimit 0',
    'nostalgia_capture_limit 5'
  ])
})

test("Half-Life's files are in Counter-Strike's folder, wherever the host has it", () => {
  assert.equal(filesOf('hldm'), 'cs16')
  assert.equal(filesOf('quake3'), 'quake3')
  const data = temp('data')
  const folders = createGameFolders(data)
  assert.equal(folders.of('hldm'), '', 'the host has chosen none')
  folders.keep('hldm', '/games/half-life')
  assert.equal(folders.of('cs16'), '/games/half-life')
  assert.equal(createGameFolders(data).of('hldm'), '/games/half-life', 'it is remembered')
})

test('a server offers the maps its copy of the game has, and all of them before there is one', () => {
  assert.deepEqual(mapsIn(gameFolder(), 'hlffa'), CLASSIC_MAPS)
  assert.deepEqual(mapsIn('', 'hlffa'), ALL_MAPS)
  assert.deepEqual(mapsIn(gameFolder(['crossfire', 'datacore']), 'hlctf'), ['datacore'])
  assert.ok(!hasGameData(temp('empty')))
  assert.throws(() => checkData('', 'crossfire'), /Choose the folder/)
  assert.throws(() => checkData(temp('empty'), 'crossfire'), /Missing valve\/gfx\.wad/)
  assert.throws(() => checkData(gameFolder(), 'disposal'), /no disposal/)
})

test("the bundle's game library goes into the engine folder, and a newer one takes its place", () => {
  const bundle = temp('bundle')
  const root = temp('root')
  assert.ok(!hasLibrary(root, bundle))
  assert.throws(() => installLibrary(root, bundle), /lacks Half-Life's game library/)
  assert.throws(() => installLibrary(root, null), /lacks Half-Life's game library/)
  const installed = path.join(root, 'valve', 'dlls', library)
  for (const version of ['one', 'two']) {
    write(path.join(bundle, BUNDLE_FOLDER, library), version)
    assert.ok(hasLibrary(root, bundle))
    installLibrary(root, bundle)
    assert.equal(fs.readFileSync(installed, 'utf8'), version)
  }
  installLibrary(root, null)
  assert.equal(fs.readFileSync(installed, 'utf8'), 'two', "the engine download's own stays without a bundle")
  assert.equal(libraryName('linux', 'x64'), 'hl_amd64.so')
  assert.equal(libraryName('win32', 'x64'), 'hl_amd64.dll')
  assert.equal(libraryName('darwin', 'arm64'), 'hl_arm64.dylib')
})

test('the server starts as Half-Life, with its rules in server.cfg and a cycle for each map', { skip: !build }, () => {
  const root = temp('root')
  const bundle = temp('bundle')
  const made = settings({ mode: 'hltdm', folder: gameFolder(), name: 'Black Mesa', slots: 12, port: 27020 })
  assert.throws(() => plan(made, root, bundle), /Install the engine first/)
  write(path.join(root, build?.[2] ?? ''))
  write(path.join(root, 'cstrike', 'dlls', build?.[3] ?? ''))
  assert.throws(() => plan(made, root, bundle), /lacks Half-Life's game library/)
  fillBundle(bundle)
  const { args, options, console } = plan(made, root, bundle)
  const line = args.join(' ')
  assert.match(line, /-game valve\b/)
  assert.match(line, /\+mp_teamplay 1\b/)
  assert.match(line, /\+maxplayers 12 \+map crossfire$/)
  assert.ok(!args.some(arg => arg.includes(';')), 'the console would split a line there')
  assert.equal(options.cwd, root)
  // Windows' engine reads no standard input: a launch that doesn't say so has a console that hears nothing.
  assert.equal(console, consoleKind)
  const config = fs.readFileSync(path.join(root, 'valve', 'server.cfg'), 'utf8').split('\n')
  for (const expected of [
    'hostname "Black Mesa"',
    'mp_teamplay 1',
    'mp_teamlist "hgrunt;scientist"',
    'mp_fraglimit 30',
    // Xash3D tells players' games the limits only this way, and our HUD's clock counts down from them.
    'serverinfo mp_fraglimit 30',
    `serverinfo mp_timelimit ${made.rules.minutes}`
  ])
    assert.ok(config.includes(expected), expected)
  // The game makes its teams from the list there is before server.cfg.
  assert.equal(fs.readFileSync(path.join(root, 'valve', 'game.cfg'), 'utf8'), 'mp_teamlist "hgrunt;scientist"\n')
  for (const map of ALL_MAPS)
    assert.equal(fs.readFileSync(path.join(root, 'valve', cycleFile(map)), 'utf8').trim(), map)
})

/** An engine folder and a bundle with everything a server needs, AMX Mod X too. */
function withAmxx(): { root: string; bundle: string } {
  const root = temp('root')
  const bundle = temp('bundle')
  write(path.join(root, build?.[2] ?? ''))
  write(path.join(root, 'cstrike', 'dlls', build?.[3] ?? ''))
  fillBundle(bundle)
  return { root, bundle }
}

test('a server loads AMX Mod X with gamedata for its own library', { skip: !build || !supported }, () => {
  const { root, bundle } = withAmxx()
  const { args } = plan(settings({ folder: gameFolder() }), root, bundle)
  assert.equal(args[0], '-dll')
  assert.match(args[1] ?? '', /^addons\/metamod\/dlls\/metamod\./)
  const addons = path.join(root, 'valve', 'addons')
  const read = (file: string) => fs.readFileSync(path.join(addons, file), 'utf8').trim()
  assert.equal(read('metamod/config.ini'), `gamedll dlls/${library}`)
  const modules = read('amxmodx/configs/modules.ini').split('\n')
  assert.deepEqual(modules, ['engine', 'fakemeta', 'fun', 'hamsandwich'], "none of Counter-Strike's")
  const gamedata = 'common.games/virtual.games/valve/offsets-common.txt'
  assert.equal(read(`amxmodx/data/gamedata/${gamedata}`), `halflife/gamedata/${gamedata}`)
  assert.ok(!fs.existsSync(path.join(root, 'cstrike', 'addons')), "Counter-Strike's folder is left alone")
})

test(
  'a server runs its locked plugins and those its host chose, each in this game’s build',
  { skip: !build || !supported },
  () => {
    const { root, bundle } = withAmxx()
    const folder = gameFolder(['crossfire', 'stalkyard'])
    const amxx = { enabled: true, plugins: ['ping_kicker'], options: { ping_kicker: { limit: '150' } } }
    plan(settings({ folder, amxx, localAdmin: true, map: 'crossfire' }), root, bundle)
    const addons = path.join(root, 'valve', 'addons', 'amxmodx')
    const read = (file: string) => fs.readFileSync(path.join(addons, file), 'utf8').trim().split('\n')
    const chosen = ['ultimate_sounds', 'votekick', 'nostalgia_admin', 'nostalgia_advert', 'ping_kicker'].map(
      id => id + '.amxx'
    )
    assert.deepEqual(read('configs/plugins.ini'), chosen)
    // Counter-Strike's own builds have the same names at the top of the bundle.
    for (const file of chosen) assert.deepEqual(read('plugins/' + file), ['halflife/' + file])
    assert.deepEqual(read('configs/amxx.cfg'), ['nostalgia_local_admin 1', 'nostalgia_maxping 150'])
    assert.deepEqual(read('data/nostalgia_maplist.ini').slice(1), ['crossfire', 'stalkyard'])
    assert.ok(read('data/nostalgia_hosts.ini').includes('127.0.0.1'))
    const sounds = fs.readdirSync(path.join(root, 'valve/sound/nostalgia'))
    assert.ok(sounds.includes('humiliation.wav'))
    assert.ok(!sounds.includes('prepare.wav'), "a round's sounds stay out of a game without rounds")
  }
)

test(
  'a mode brings its own plugin, which no host switches and no other mode loads',
  { skip: !build || !supported },
  () => {
    const { root, bundle } = withAmxx()
    const folder = gameFolder()
    const plugins = path.join(root, 'valve/addons/amxmodx/configs/plugins.ini')
    plan(settings({ mode: 'hllms', folder }), root, bundle)
    assert.equal(fs.readFileSync(plugins, 'utf8').split('\n')[0], 'nostalgia_lastman.amxx')
    plan(settings({ mode: 'hlinstagib', folder }), root, bundle)
    assert.equal(fs.readFileSync(plugins, 'utf8').split('\n')[0], 'nostalgia_instagib.amxx')
    assert.match(fs.readFileSync(path.join(root, 'valve/server.cfg'), 'utf8'), /^mp_teamplay 0$/m)
    assert.ok(!catalog.some(plugin => plugin.id === 'nostalgia_instagib'))
    const valve = (file: string) => path.join(root, 'valve', file)
    assert.ok(!fs.existsSync(valve('models/nostalgia/flag.mdl')))
    plan({ ...defaults('hlctf'), folder }, root, bundle)
    assert.equal(fs.readFileSync(plugins, 'utf8').split('\n')[0], 'nostalgia_ctf.amxx')
    assert.equal(fs.readFileSync(valve('game.cfg'), 'utf8'), 'mp_teamlist "blue;red"\n')
    assert.match(
      fs.readFileSync(valve('addons/amxmodx/configs/amxx.cfg'), 'utf8'),
      /^nostalgia_capture_limit 10$/m,
      'the plugin has its variable by then'
    )
    for (const file of ['models/nostalgia/flag.mdl', 'sound/nostalgia/ctf/redscores.wav'])
      assert.ok(fs.existsSync(valve(file)), file)
    for (const map of FLAG_MAPS) assert.ok(fs.existsSync(valve(`addons/amxmodx/data/ctf/${map}.ctf`)), map)
    plan(settings({ folder }), root, bundle)
    assert.doesNotMatch(fs.readFileSync(plugins, 'utf8'), /instagib/)
    const off = settings({ mode: 'hlinstagib', amxx: { enabled: false, plugins: [], options: {} } })
    assert.throws(() => prepare(root, null, off), /Instagib needs AMX Mod X/)
  }
)

test(
  "the advertisement hangs in every mode at the spots of the server's maps, with the host's own picture or Nostalgia's",
  { skip: !build || !supported },
  () => {
    const { root, bundle } = withAmxx()
    const folder = gameFolder(['crossfire', 'stalkyard', 'boot_camp'])
    const valve = path.join(root, 'valve')
    const text = () => fs.readFileSync(path.join(valve, 'addons/amxmodx/configs/nostalgia_advert.ini'), 'utf8')
    const ours = spriteName(fs.readFileSync(path.join(bundle, advertSprite)))
    for (const { id } of hldm.modes) {
      plan({ ...defaults(id), folder }, root, bundle)
      assert.deepEqual(fs.readdirSync(path.join(valve, 'sprites')), [ours], id)
      assert.ok(fs.existsSync(path.join(valve, 'addons/amxmodx/plugins/nostalgia_advert.amxx')), id)
    }
    plan(settings({ folder }), root, bundle)
    assert.match(text(), new RegExp(`sprite sprites/${ours}\nsize 8 4\n\\[crossfire\\]\n1 2 3 0 90 0 256 128 90\n$`))
    assert.ok(!fs.existsSync(path.join(root, 'cstrike', 'sprites')), "Counter-Strike's folder is left alone")

    const own = writeSprite({ width: 16, height: 8, frames: [new Uint8Array(128)], palette: new Uint8Array(768) })
    const hash = 'a'.repeat(64)
    const store = { read: (asked: string) => (asked === hash ? own : undefined) } as AdvertStore
    const { amxx } = settings()
    const options = { ...amxx.options, nostalgia_advert: { picture: hash } }
    plan(settings({ folder, amxx: { ...amxx, options } }), root, bundle, store)
    assert.deepEqual(fs.readdirSync(path.join(valve, 'sprites')), [spriteName(own)])
    assert.match(text(), /size 16 8/)
  }
)

test('plugins are checked: known ones only, the locked ones always on, a value for each setting', () => {
  const amxx = (value: unknown) => validate({ ...settings(), amxx: value }).amxx
  assert.throws(() => amxx({ enabled: true, plugins: ['war3ft'] }), /Invalid AMX Mod X settings/)
  assert.throws(() => amxx({ plugins: [] }), /Invalid AMX Mod X settings/)
  const on = amxx({ enabled: true, plugins: ['welcome'], options: { ping_kicker: { limit: 'fast' } } })
  assert.deepEqual(on.plugins, ['ultimate_sounds', 'votekick', 'nostalgia_admin', 'nostalgia_advert', 'welcome'])
  assert.deepEqual(on.options, { nostalgia_advert: { picture: '' }, ping_kicker: { limit: '200' } })
  // A server from before the game had plugins gets them, but no new admins.
  const { amxx: _amxx, localAdmin: _localAdmin, ...before } = settings()
  assert.equal(validate(before).localAdmin, false)
  assert.deepEqual(validate(before).amxx, defaults().amxx)
})

test(
  'a system without AMX Mod X runs the game alone, and a build that lost it says so',
  { skip: !build || !supported },
  () => {
    const { root, bundle } = withAmxx()
    const off = settings({ amxx: { enabled: false, plugins: [], options: {} }, localAdmin: false })
    assert.deepEqual(prepare(root, null, off), { args: [], bots: false })
    assert.throws(() => prepare(root, null, { ...off, bots: playing() }), /Bots need AMX Mod X/)
    fs.rmSync(path.join(bundle, 'halflife/votekick.amxx'))
    assert.throws(() => plan(settings({ folder: gameFolder() }), root, bundle), /AMX Mod X files are missing/)
  }
)

test("an addons folder Nostalgia Server didn't make is left alone", { skip: !supported }, () => {
  const { root, bundle } = withAmxx()
  write(path.join(root, 'valve/addons/mine.txt'))
  assert.throws(() => prepare(root, bundle, settings()), /unmanaged addons folder/)
})

test('bots are checked, off until the host wants them, and never fill past the slots', () => {
  const { bots, ...before } = settings()
  assert.equal(bots.enabled, false)
  assert.deepEqual(validate(before).bots, defaultBots(), 'a server from before the game had bots')
  assert.equal(validate({ ...settings(), slots: 4, bots: playing({ fill: 9 }) }).bots.fill, 4)
  for (const bad of ['on', { fill: 0 }, { skill: 5 }, { enabled: 1 }, { playWhenEmpty: 'no' }])
    assert.throws(() => validate({ ...settings(), bots: bad }), /[Bb]ot/)
})

test("the bots' own words for the settings: a slot stays free, and 1 is their best skill", () => {
  assert.deepEqual(botCommands(playing({ fill: 8, skill: 4 }), 8), [
    'jk_botti max_bots 7',
    'jk_botti botskill 1',
    'jk_botti bot_join_after_player 1'
  ])
  const [none, skill, waits] = botCommands({ ...defaultBots(), skill: 0, playWhenEmpty: true }, 16)
  assert.deepEqual(
    [none, skill, waits],
    ['jk_botti max_bots 0', 'jk_botti botskill 5', 'jk_botti bot_join_after_player 0']
  )
  const config = botConfig(playing(), 16, true).split('\n')
  for (const line of ['min_bots 0', 'max_bots 6', 'autowaypoint 1', 'bot_chat_percent 0'])
    assert.ok(config.includes(line), line)
  assert.ok(botConfig(playing(), 16, false).includes('autowaypoint 0'))
})

test('the bots load with every server, know the classic maps and keep what they learned', { skip: !supported }, () => {
  const { root, bundle } = withAmxx()
  assert.equal(botsAvailable(bundle), false)
  assert.equal(prepare(root, bundle, settings()).bots, false, 'a bundle without them still runs the game')
  assert.throws(() => prepare(root, bundle, settings({ bots: playing() })), /lacks Half-Life's bots/)

  write(path.join(bundle, 'halflife', libraryFile('jk_botti_mm')))
  for (const map of ['crossfire', 'op4_park'])
    write(path.join(bundle, `halflife/jk_botti/waypoints/${map}.wpt`), 'ours')
  const addons = path.join(root, 'valve/addons')
  const learned = path.join(addons, 'jk_botti/waypoints/xen_dm.wpt')
  write(learned, 'theirs')
  assert.equal(prepare(root, bundle, settings()).bots, true, 'so they can be turned on while it runs')
  const read = (file: string) => fs.readFileSync(path.join(addons, file), 'utf8')
  assert.match(read('metamod/plugins.ini'), /amxmodx[^\n]*\n\w+ addons\/jk_botti\/dlls\/jk_botti_mm\.\w+\n$/)
  assert.deepEqual(read('jk_botti/jk_botti_names.txt').trim().split('\n'), names)
  assert.deepEqual(fs.readdirSync(path.dirname(learned)).toSorted(), ['crossfire.wpt', 'xen_dm.wpt'])
  assert.equal(fs.readFileSync(learned, 'utf8'), 'theirs')
  assert.match(read('jk_botti/jk_botti.cfg'), /^max_bots 0$[^]*^autowaypoint 0$/m)
  assert.match(read('jk_botti/jk_botti_xen_dm.cfg'), /^autowaypoint 1$/m)

  // A save while the server runs holds on the next map too.
  refreshConfig(root, settings({ bots: playing({ fill: 9 }) }))
  for (const file of ['jk_botti.cfg', 'jk_botti_xen_dm.cfg']) assert.match(read(`jk_botti/${file}`), /^max_bots 9$/m)
})

test('bot changes reach a running server only when they loaded with it', () => {
  const { run } = running()
  const next = { ...run.settings, slots: 4, bots: playing({ skill: 3 }) }
  assert.deepEqual(configure(run, next, false), [])
  run.notes = begin({ bots: true })
  assert.deepEqual(configure(run, next, false), ['jk_botti max_bots 6', 'jk_botti botskill 2'])
})

test('a save reaches a running server through its console: only what changed', () => {
  const { run } = running()
  const next = { ...run.settings, name: 'Xen', rules: { ...run.settings.rules, frags: 50, weaponStay: true } }
  assert.deepEqual(configure(run, next, false), [
    'hostname "Xen"',
    'mp_fraglimit 50',
    'mp_weaponstay 1',
    'serverinfo mp_fraglimit 50'
  ])
  assert.deepEqual(configure(run, run.settings, false), [])
  const limits = 2 // in the server's info as well
  assert.equal(ruleCvars(run.settings.rules, 'hlffa').length, Object.keys(run.settings.rules).length + limits)
})

test('a map change goes to a map the game has', () => {
  const { run } = running()
  assert.equal(changeMap(run, 'stalkyard'), 'changelevel stalkyard')
  assert.throws(() => changeMap(run, 'c1a0'), /a map this server offers/)
  assert.throws(() => changeMap(run, 'rustmill'), /no rustmill/)
})

test('a match that ends at its limits plays the map again, or the next one of the rotation', () => {
  const still = running()
  online(still.run, [])
  online(still.run, [])
  assert.deepEqual(still.sent, ['mapcyclefile nostalgia_next_crossfire.txt'], 'the game is told once')
  still.run.map = 'stalkyard'
  online(still.run, [])
  assert.equal(still.sent.at(-1), 'mapcyclefile nostalgia_next_stalkyard.txt')

  const { run, sent } = running({ rotate: true })
  const changed: string[] = []
  const tools = { log: () => {}, changeMap: (map: string) => void changed.push(map) }
  online(run, [])
  assert.deepEqual(sent, [], 'the rotation says where to go')
  const until = 10 * WARNING
  rotate(run, { next: 'boot_camp', until, players: 2 }, tools, 0)
  assert.deepEqual(sent, ['mapcyclefile nostalgia_next_boot_camp.txt'])
  rotate(run, { next: 'boot_camp', until, players: 2 }, tools, until - WARNING)
  rotate(run, { next: 'boot_camp', until, players: 2 }, tools, until - 1000)
  assert.deepEqual(sent.slice(1), ['say Next map: boot_camp, in 30 seconds.'], 'players are told once')
  rotate(run, { next: 'boot_camp', until, players: 2 }, tools, until)
  assert.deepEqual(changed, ['boot_camp'])
})

test('the console says what the plugins do: ready, a new game, and who is who', () => {
  const { run, sent } = running()
  run.root = temp('root')
  heard(run, '[Nostalgia] AMX Mod X core loaded')
  for (const line of ['[Nostalgia] Ultimate Sounds 1.7 ready', '[Nostalgia] Admins ready']) heard(run, line)
  const data = path.join(run.root, 'valve/addons/amxmodx/data')
  write(path.join(data, 'nostalgia_players.ini'), '"7" "2" "0" "Gordon"\n')
  const state = online(run, [{ name: 'Gordon', score: 2, seconds: 9 }])
  assert.deepEqual(state.roster, [{ name: 'Gordon', score: 2, seconds: 9, userid: 7, role: 'admin', bot: false }])
  assert.deepEqual([state.amxxLoaded, state.unconfirmed], [true, []])
  assert.ok(commands(run).includes('amxx plugins'))
  mapChanged(run, { log: () => assert.fail('it started'), changeMap: () => {} })
  assert.equal(sent.at(-1), 'amxx plugins')
  // A new game gives the map its whole time again.
  run.mapSince = 1
  run.notes.announced = 'stalkyard 5'
  heard(run, '[Nostalgia] New game')
  assert.ok((run.mapSince ?? 0) > 1)
  assert.equal(run.notes.announced, undefined)
  heard(run, 'L 12/27/2026 - 15:00:00: -------- Mapchange to crossfire --------')
  assert.deepEqual(online(run, []).unconfirmed, ['ultimate_sounds', 'nostalgia_admin'])
})

test('a mode whose plugin did not start says so, as the server would run a plain deathmatch', () => {
  const { run } = running({ mode: 'hlinstagib' })
  const logged: string[] = []
  const tools = { log: (text: string) => void logged.push(text), changeMap: () => {} }
  heard(run, '[Nostalgia] AMX Mod X core loaded')
  mapChanged(run, tools)
  assert.match(logged.join(), /^Instagib did not confirm startup/)
  heard(run, '[Nostalgia] Instagib ready')
  mapChanged(run, tools)
  assert.equal(logged.length, 1)
})

test("another game's server on the port isn't taken for this one's", () => {
  const reply = Buffer.from('\xff\xff\xff\xffI1HL\0crossfire\0valve\0Half-Life\0\0\0\x03\x10\x01', 'latin1')
  assert.deepEqual(parseInfo(reply, 'valve'), { name: 'HL', map: 'crossfire', players: 3, slots: 16, bots: 1 })
  assert.equal(parseInfo(reply, 'cstrike'), undefined)
})

test('the Rules section walks the limits in words, and friendly fire needs teams', () => {
  assert.equal(formatLimit('frags', 0, 'hlffa'), 'No limit')
  assert.equal(formatLimit('frags', 1, 'hlffa'), '1 frag')
  assert.equal(formatLimit('frags', 10, 'hllms'), '10 wins')
  assert.equal(limitLabel('frags', 'hllms'), 'Win limit')
  assert.equal(formatLimit('frags', 1, 'hlctf'), '1 capture')
  assert.equal(limitLabel('frags', 'hlctf'), 'Capture limit')
  assert.equal(ruleUnused('friendlyFire', 'hlctf'), undefined)
  assert.equal(limitLabel('frags', 'hltdm'), 'Frag limit')
  assert.equal(formatLimit('minutes', 15, 'hllms'), '15 min')
  assert.equal(stepLimit('frags', 30, 1), 40)
  assert.equal(stepLimit('frags', 33, -1), 30)
  assert.equal(stepLimit('minutes', 60, 1), 60)
  assert.ok(ruleUnused('friendlyFire', 'hlffa'))
  assert.equal(ruleUnused('friendlyFire', 'hltdm'), undefined)
  assert.ok(ruleUnused('weaponStay', 'hlinstagib'))
  assert.ok(ruleUnused('fallDamage', 'hlinstagib'))
  assert.equal(ruleUnused('flashlight', 'hlinstagib'), undefined)
  assert.ok(ruleUnused('forceRespawn', 'hllms'))
  assert.equal(ruleUnused('fallDamage', 'hllms'), undefined)
})
