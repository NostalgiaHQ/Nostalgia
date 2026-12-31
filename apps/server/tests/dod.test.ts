// Day of Defeat's servers: their settings, what starts them, and what they are told while they run.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import type { AdvertStore } from '../src/main/advert-store.ts'
import { advertSprite, dodSpots, spriteName } from '../src/main/advert.ts'
import { type BotSettings, defaultBots, names } from '../src/games/bots.ts'
import { prepare, required } from '../src/games/dod/amxx.ts'
import { botCommands, botsAvailable } from '../src/games/dod/bots.ts'
import { defaults, validate } from '../src/games/dod/config.ts'
import { checkData, hasGameData, mapsIn } from '../src/games/dod/game-folder.ts'
import { dod } from '../src/games/dod/game.ts'
import { plan, refreshConfig } from '../src/games/dod/launch.ts'
import { library } from '../src/games/dod/library.ts'
import { ALL_MAPS, FLAG_MAPS } from '../src/games/dod/maps.ts'
import { rulesFor, startingRules } from '../src/games/dod/modes.ts'
import {
  CLASS_STEPS,
  formatClass,
  formatKills,
  pluginCvars,
  ROLES,
  ruleCvars,
  TEAMS
} from '../src/games/dod/options.ts'
import { catalog } from '../src/games/dod/plugins.ts'
import { begin, changeMap, configure, type DodRun, heard, online } from '../src/games/dod/run.ts'
import type { DodSettings } from '../src/games/dod/settings.ts'
import { downloadGame } from '../src/games/dod/steam.ts'
import { readLog } from '../src/games/goldsrc/chat.ts'
import { library as libraryFile, libraryNames } from '../src/games/goldsrc/libraries.ts'
import { cycleFile } from '../src/games/goldsrc/map-cycle.ts'
import { parseInfo } from '../src/games/goldsrc/query.ts'
import { formatMinutes, stepThrough } from '../src/games/limits.ts'
import { build } from '../src/main/runtime.ts'
import { filesOf, gameOfMode, withMode } from '../src/shared/games.ts'
import { writeSprite } from '../src/shared/sprite.ts'
import { siteMod, webMod } from '../src/web/play.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-dod-${name}-`))

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/** A copy of Day of Defeat with these maps. */
function gameFolder(maps: readonly string[] = ALL_MAPS): string {
  const folder = temp('game')
  for (const file of ['valve/gfx.wad', 'dod/gfx.wad', 'dod/liblist.gam', ...maps.map(map => `dod/maps/${map}.bsp`)])
    write(path.join(folder, file))
  return folder
}

const settings = (extra: Partial<DodSettings> = {}): DodSettings => ({ ...defaults(), ...extra })

const playing = (extra: Partial<BotSettings> = {}): BotSettings => ({ ...defaultBots(), enabled: true, ...extra })

/** Whether this system has a build of AMX Mod X. */
const supported = !!libraryNames()

const picture = (width: number, height: number) =>
  writeSprite({ width, height, frames: [new Uint8Array(width * height)], palette: new Uint8Array(768) })

/** Writes what AMX Mod X needs into a bundle: files that say their own names, but for the advertisement's. */
function fillBundle(bundle: string): void {
  for (const file of required()) write(path.join(bundle, file), file)
  fs.writeFileSync(path.join(bundle, advertSprite), picture(8, 4))
  write(path.join(bundle, dodSpots), '[dod_anzio]\n1 2 3 0 90 0 256 128 90\n')
}

/** An engine folder and a bundle with everything a server needs but the bots. */
function withAmxx(): { root: string; bundle: string } {
  const root = temp('root')
  const bundle = temp('bundle')
  write(path.join(root, build?.[2] ?? ''))
  write(path.join(root, 'cstrike', 'dlls', build?.[3] ?? ''))
  fillBundle(bundle)
  return { root, bundle }
}

/** Adds the bots to such a bundle. */
function addBots(bundle: string): void {
  const files = [libraryFile('yapb'), 'yapb/conf/gamedef.cfg', 'yapb/conf/difficulty.cfg']
  for (const file of [...files, 'yapb/conf/ann/dod_anzio.ann', 'yapb/data/graph/dod_anzio.graph'])
    write(path.join(bundle, 'dayofdefeat', file), file)
}

/** A running server and the lines its console was sent. */
function running(extra: Partial<DodSettings> = {}): { run: DodRun; sent: string[] } {
  const sent: string[] = []
  const run = { settings: settings(extra), notes: begin(), link: { send: (line: string) => sent.push(line) } }
  return { run: run as unknown as DodRun, sent }
}

test('a new server passes its own check unchanged, on the 22 maps the game comes with', () => {
  assert.deepEqual(validate(structuredClone(defaults()) as unknown as Record<string, unknown>), defaults())
  assert.equal(defaults().map, 'dod_anzio')
  assert.equal(new Set(ALL_MAPS).size, 22)
  const grouped = dod.mapGroups(ALL_MAPS).flatMap(group => group.maps)
  assert.deepEqual(grouped.toSorted(), ALL_MAPS.toSorted(), 'each map is in one group')
  assert.equal(gameOfMode('dodobj').id, 'dod')
  assert.throws(() => withMode(defaults(), 'hlffa'), /Choose one of Day of Defeat's modes/)
})

test('settings are checked: the mode, the maps, the time limit, the switches and the class limits', () => {
  const check = (extra: object) => validate({ ...defaults(), ...extra })
  const rules = (extra: object) => check({ rules: { ...defaults().rules, ...extra } }).rules
  assert.throws(() => check({ mode: 'hlffa' }), /Choose one of Day of Defeat's modes/)
  assert.throws(() => check({ map: 'crossfire' }))
  for (const minutes of [-1, 2.5, 181, '20']) assert.throws(() => rules({ minutes }), /time limit from 0 to 180/)
  assert.throws(() => rules({ friendlyFire: 1 }), /Turn friendly fire on or off/)
  for (const snipers of [-2, 33, 1.5, '1']) assert.throws(() => rules({ classes: { snipers } }), /limit .* for snipers/)
  // Rules saved by an older release lack the later ones.
  assert.deepEqual(rules({ classes: { snipers: 0 } }).classes, { ...defaults().rules.classes, snipers: 0 })
  assert.deepEqual(check({ rules: undefined }).rules, defaults().rules)
})

test('the Manage window has Bots, Plugins and Admins, who move players between the sides', () => {
  for (const section of ['plugins', 'admins', 'bots'] as const) assert.ok(dod.sections.includes(section), section)
  // The admin plugin reads these words (native/plugins/nostalgia_admin.sma, DOD_TEAMS).
  assert.deepEqual(
    TEAMS.map(team => team.id),
    ['Allies', 'Axis', 'SPEC']
  )
  const plugin = fs.readFileSync(path.join(import.meta.dirname, '../native/plugins/nostalgia_admin.sma'), 'utf8')
  assert.ok(plugin.includes(`DOD_TEAMS[][] = { "", ${TEAMS.map(team => `"${team.id}"`).join(', ')} }`))
})

test('plugins and bots are checked: known plugins, the locked ones on, and bots within the slots', () => {
  const check = (extra: object) => validate({ ...defaults(), ...extra })
  assert.throws(() => check({ amxx: { enabled: true, plugins: ['war3ft'] } }), /Invalid AMX Mod X settings/)
  const { amxx } = check({ amxx: { enabled: true, plugins: ['welcome'], options: {} } })
  assert.deepEqual(amxx.plugins, ['votekick', 'nostalgia_admin', 'nostalgia_advert', 'welcome'])
  assert.equal(defaults().bots.enabled, false)
  assert.equal(check({ slots: 4, bots: playing({ fill: 9 }) }).bots.fill, 4)
  assert.throws(() => check({ bots: playing({ skill: 7 }) }), /bot skill/)
  assert.throws(() => check({ localAdmin: 'yes' }), /Invalid admin setting/)
  const { localAdmin: _localAdmin, ...before } = defaults()
  assert.equal(validate(before).localAdmin, false, 'no player becomes an admin without a word from the host')
})

test('Ultimate Sounds is off until the host switches it on, and stays as they left it', () => {
  const plugins = (chosen: readonly string[]) =>
    validate({ ...defaults(), amxx: { enabled: true, plugins: chosen } }).amxx.plugins
  assert.ok(catalog.some(plugin => plugin.id === 'ultimate_sounds' && !plugin.required))
  assert.ok(!defaults().amxx.plugins.includes('ultimate_sounds'))
  assert.ok(!plugins(['votekick']).includes('ultimate_sounds'))
  assert.ok(plugins(['votekick', 'ultimate_sounds']).includes('ultimate_sounds'))
})

test(
  'a server runs its locked plugins and those its host chose, each in this game’s build',
  { skip: !build || !supported },
  () => {
    const { root, bundle } = withAmxx()
    const folder = gameFolder(['dod_anzio', 'dod_kalt'])
    const amxx = { enabled: true, plugins: ['ping_kicker'], options: { ping_kicker: { limit: '150' } } }
    const { args, bots } = plan(settings({ folder, amxx, localAdmin: true }), root, bundle)
    assert.match(args.slice(0, 2).join(' '), /^-dll addons\/metamod\/dlls\/metamod\./)
    assert.equal(bots, false, 'a bundle without them still runs the game')
    const read = (file: string) =>
      fs
        .readFileSync(path.join(root, 'dod/addons', file), 'utf8')
        .trim()
        .split('\n')
    assert.deepEqual(read('metamod/config.ini'), [`gamedll dlls/${library.fileName()}`])
    assert.deepEqual(read('amxmodx/configs/modules.ini'), ['engine', 'fakemeta', 'fun', 'hamsandwich'])
    const gamedata = 'common.games/virtual.games/dod/offsets-common.txt'
    assert.deepEqual(read(`amxmodx/data/gamedata/${gamedata}`), [`dayofdefeat/gamedata/${gamedata}`])
    // What our page needs comes first, on every server.
    const chosen = [
      'nostalgia_bots',
      'nostalgia_killer',
      'votekick',
      'nostalgia_admin',
      'nostalgia_advert',
      'ping_kicker'
    ]
    assert.deepEqual(
      read('amxmodx/configs/plugins.ini'),
      chosen.map(id => id + '.amxx')
    )
    // The other games' builds have the same names.
    for (const id of chosen) assert.deepEqual(read(`amxmodx/plugins/${id}.amxx`), [`dayofdefeat/${id}.amxx`])
    assert.deepEqual(read('amxmodx/configs/amxx.cfg'), ['nostalgia_local_admin 1', 'nostalgia_maxping 150'])
    assert.deepEqual(read('amxmodx/data/nostalgia_maplist.ini').slice(1), ['dod_anzio', 'dod_kalt'])
    assert.ok(read('amxmodx/data/nostalgia_hosts.ini').includes('127.0.0.1'))
    assert.ok(fs.existsSync(path.join(root, 'dod/sound/nostalgia/humiliation.wav')))
    for (const id of [...catalog.map(plugin => plugin.id), 'nostalgia_killer'])
      assert.ok(required().includes(`dayofdefeat/${id}.amxx`), id)
  }
)

test(
  "the advertisement hangs at the spots of the server's maps, with the host's own picture or Nostalgia's",
  { skip: !build || !supported },
  () => {
    const { root, bundle } = withAmxx()
    const folder = gameFolder()
    const text = () => fs.readFileSync(path.join(root, 'dod/addons/amxmodx/configs/nostalgia_advert.ini'), 'utf8')
    plan(settings({ folder }), root, bundle)
    assert.match(text(), /\[dod_anzio\]\n1 2 3 0 90 0 256 128 90\n$/)
    const [own, hash] = [picture(16, 8), 'a'.repeat(64)]
    const store = { read: (asked: string) => (asked === hash ? own : undefined) } as AdvertStore
    const { amxx } = settings()
    const options = { ...amxx.options, nostalgia_advert: { picture: hash } }
    plan(settings({ folder, amxx: { ...amxx, options } }), root, bundle, store)
    assert.deepEqual(fs.readdirSync(path.join(root, 'dod/sprites')), [spriteName(own)])
  }
)

test('a system without AMX Mod X runs the game alone, and bots need it', () => {
  const off = settings({ amxx: { enabled: false, plugins: [], options: {} } })
  assert.deepEqual(prepare(temp('root'), null, off), { args: [], bots: false })
  assert.throws(() => prepare(temp('root'), null, { ...off, bots: playing() }), /Bots need AMX Mod X/)
  assert.throws(() => prepare(temp('root'), null, settings()), /Required AMX Mod X files are missing/)
})

test(
  'the bots load with every server, know the maps, stay off the network and keep a slot free',
  { skip: !supported },
  () => {
    const { root, bundle } = withAmxx()
    assert.equal(botsAvailable(bundle), false)
    assert.throws(() => prepare(root, bundle, settings({ bots: playing() })), /lacks Day of Defeat's bots/)
    addBots(bundle)
    assert.equal(prepare(root, bundle, settings()).bots, true, 'so they can be turned on while it runs')
    const read = (file: string) => fs.readFileSync(path.join(root, 'dod/addons', file), 'utf8')
    assert.match(read('metamod/plugins.ini'), /amxmodx[^\n]*\n\w+ addons\/yapb\/bin\/yapb\.\w+\n$/)
    for (const file of ['data/graph/dod_anzio.graph', 'conf/ann/dod_anzio.ann', 'conf/gamedef.cfg'])
      assert.equal(read(`yapb/${file}`), `yapb/${file}`)
    assert.deepEqual(
      read('yapb/conf/names.cfg').trim().split('\n').slice(1, -1),
      names.map(name => '  ' + name)
    )
    assert.match(read('yapb/conf/yapb.cfg'), /^yb_quota_mode fill\nyb_quota 0$[^]*^yb_chat 0$[^]*^yb_graph_url ""$/m)
    assert.match(read('yapb/conf/custom.cfg'), /CheckConnectivityHost = 127\.0\.0\.1:/)

    // A save while the server runs holds on the next map too, as does what the bots learned.
    write(path.join(root, 'dod/addons/yapb/data/train/dod_anzio.prc'), 'theirs')
    refreshConfig(root, settings({ bots: playing({ fill: 9 }) }))
    assert.match(read('yapb/conf/yapb.cfg'), /^yb_quota 9$/m)
    prepare(root, bundle, settings())
    assert.equal(read('yapb/data/train/dod_anzio.prc'), 'theirs')

    assert.deepEqual(botCommands(playing({ fill: 8, skill: 4 }), 8), [
      'yb_quota 7',
      'yb_difficulty 4',
      'yb_join_after_player 1'
    ])
    assert.equal(botCommands(playing({ playWhenEmpty: true }), 8)[2], 'yb_join_after_player 0')
  }
)

test('bot changes reach a running server only when they loaded with it', () => {
  const { run } = running()
  const next = { ...run.settings, slots: 4, bots: playing({ skill: 3 }) }
  assert.deepEqual(configure(run, next, false), [])
  run.notes = begin({ bots: true })
  assert.deepEqual(configure(run, next, false), ['yb_quota 6', 'yb_difficulty 3'])
})

test('the server says which of its plugins started', () => {
  const plugins = [...settings().amxx.plugins, 'ultimate_sounds']
  const { run } = running({ amxx: { ...settings().amxx, plugins } })
  run.root = temp('root')
  heard(run, '[Nostalgia] AMX Mod X core loaded')
  heard(run, '[Nostalgia] Admins ready')
  assert.deepEqual(online(run, []).unconfirmed, ['ultimate_sounds'])
  heard(run, '[Nostalgia] Ultimate Sounds 1.7 ready')
  assert.deepEqual(online(run, []).unconfirmed, [])
})

test('each rule is the console variable the game reads', () => {
  const { rules } = defaults()
  const changed = { ...rules, friendlyFire: true, classes: { ...rules.classes, snipers: 1, rockets: 0 } }
  const lines = ruleCvars(changed, 'dodobj')
  for (const line of [
    'mp_timelimit 20',
    'mp_friendlyfire 1',
    'mp_tkpenalty 6',
    'mp_teamlimit 2',
    'mp_limitalliesspring 1',
    'mp_limitbritsniper 1',
    'mp_limitaxisscopedkar 1',
    'mp_limitaxisfg42s 1',
    'mp_limitaxispschreck 0',
    'mp_limitalliesthompson -1',
    // Nobody can choose a mortar, so the menus should not offer one.
    'mp_limitaxismortar 0'
  ])
    assert.ok(lines.includes(line), line)
  for (const name of ['alliesgarand', 'alliescarbine', 'axiskar', 'axisk43', 'britlight'])
    assert.ok(lines.includes(`mp_limit${name} -1`), 'riflemen have no limit')
  // The kill limit is Team Deathmatch's, and its plugin's.
  assert.deepEqual(pluginCvars({ ...rules, kills: 50 }, 'dodobj'), [])
  assert.deepEqual(pluginCvars({ ...rules, kills: 50 }, 'dodtdm'), ['nostalgia_kill_limit 50'])
  const classes = ROLES.flatMap(role => role.classes)
  assert.equal(new Set(classes).size, classes.length, 'each class has one role')
})

test('Snipers Only opens the scoped rifles to everyone and closes the other classes, whatever the host limited', () => {
  const made = defaults('dodsnipers')
  const limits = ruleCvars({ ...made.rules, classes: { ...made.rules.classes, snipers: 0 } }, made.mode).filter(line =>
    line.startsWith('mp_limit')
  )
  const open = limits.filter(line => !line.endsWith(' 0'))
  assert.deepEqual(open.toSorted(), [
    'mp_limitalliesspring -1',
    'mp_limitaxisfg42s -1',
    'mp_limitaxisscopedkar -1',
    'mp_limitbritsniper -1'
  ])
  // Every class the game has: 26 of them (dlls/dod_shared.cpp).
  assert.equal(new Set(limits.map(line => line.split(' ')[0])).size, 26)
})

test('Realism has friendly fire, few of each class but the rifle, and a game that names no killer', () => {
  const { rules, mode } = defaults('dodrealism')
  const lines = ruleCvars(rules, mode)
  for (const line of [
    'mp_friendlyfire 1',
    'mp_deathmsg 0',
    'mp_fadetoblack 1',
    'mp_limitaxismg42 1',
    'mp_limitaxiskar -1'
  ])
    assert.ok(lines.includes(line), line)
  // Another mode on the same server has them back.
  for (const line of ['mp_deathmsg 1', 'mp_fadetoblack 0']) assert.ok(ruleCvars(rules, 'dodobj').includes(line), line)
})

test('a server that changes mode takes on its rules, but keeps what its host chose, and maps the mode has', () => {
  const from = settings({ map: 'dod_charlie', pool: [{ map: 'dod_charlie', minutes: 20 }] })
  const deathmatch = validate({ ...withMode(from, 'dodtdm') } as Record<string, unknown>)
  assert.deepEqual([deathmatch.mode, deathmatch.map], ['dodtdm', 'dod_anzio'])
  assert.ok(deathmatch.pool.every(entry => FLAG_MAPS.includes(entry.map)))
  const chosen = {
    ...startingRules('dodobj'),
    minutes: 45,
    classes: { ...startingRules('dodobj').classes, snipers: 4 }
  }
  const real = rulesFor(chosen, 'dodobj', 'dodrealism')
  assert.deepEqual([real.minutes, real.classes.snipers], [45, 4])
  assert.deepEqual([real.friendlyFire, real.classes.assault], [true, 2])
  assert.deepEqual(rulesFor(real, 'dodrealism', 'dodobj'), chosen, 'and back')
  // One mode's rules are never another's.
  startingRules('dodobj').classes.snipers = 9
  assert.equal(startingRules('dodobj').classes.snipers, 2)
})

test('the kill limit is checked, and rules saved before there was one get the usual', () => {
  const rules = (extra: object) =>
    validate({ ...defaults('dodtdm'), rules: { ...defaults('dodtdm').rules, ...extra } }).rules
  for (const kills of [-1, 1001, 1.5, '50']) assert.throws(() => rules({ kills }), /kill limit from 0 to 1000/)
  assert.equal(rules({ kills: undefined }).kills, 100)
  assert.equal(rules({ kills: 0 }).kills, 0)
})

test('the Rules section walks the limits in words, with no limit at the top', () => {
  assert.equal(stepThrough(CLASS_STEPS, 10, 1), -1)
  assert.equal(stepThrough(CLASS_STEPS, -1, 1), -1)
  assert.equal(stepThrough(CLASS_STEPS, -1, -1), 10)
  assert.equal(stepThrough(CLASS_STEPS, 7, -1), 6, 'from between two of them')
  assert.equal(stepThrough(CLASS_STEPS, 0, -1), 0)
  assert.deepEqual([-1, 0, 2].map(formatClass), ['No limit', 'None', '2 of each'])
  assert.deepEqual([0, 20].map(formatMinutes), ['No limit', '20 min'])
  assert.deepEqual([0, 100].map(formatKills), ['No limit', '100 kills'])
})

test("the game's files are in a folder of their own, which must hold Half-Life's too", async () => {
  assert.equal(filesOf('dod'), 'dod')
  const folder = gameFolder(['dod_anzio'])
  assert.ok(hasGameData(folder))
  assert.deepEqual(mapsIn(folder), ['dod_anzio'])
  assert.deepEqual(mapsIn(''), ALL_MAPS, 'every map before the download')
  assert.throws(() => checkData(folder, 'dod_kalt'), /This copy of Day of Defeat has no dod_kalt/)
  fs.rmSync(path.join(folder, 'dod/liblist.gam'))
  assert.throws(
    () => checkData(folder, 'dod_anzio'),
    /Missing dod\/liblist.gam. Choose the parent folder of valve and dod/
  )

  // SteamCMD keeps one mod of app 90 in a folder, so Counter-Strike's must not be asked for this one.
  write(path.join(folder, 'steamapps/appmanifest_90.acf'), '"AppState" { "UserConfig" { "mod" "cstrike" } }')
  const { signal } = new AbortController()
  await assert.rejects(
    downloadGame(
      ['no-such-steamcmd'],
      folder,
      () => {},
      signal,
      () => {}
    ),
    /another game \(cstrike\). Give Day of Defeat a folder of its own/
  )
})

test(
  'the server starts as Day of Defeat, with its rules in server.cfg and a cycle for each map',
  { skip: !build || !supported },
  () => {
    const root = temp('root')
    const bundle = temp('bundle')
    const made = settings({ folder: gameFolder(), name: 'Anzio Beach', slots: 20, port: 27020 })
    assert.throws(() => plan(made, root, bundle), /Install the engine first/)
    write(path.join(root, build?.[2] ?? ''))
    write(path.join(root, 'cstrike', 'dlls', build?.[3] ?? ''))
    assert.throws(() => plan(made, root, bundle), /lacks Day of Defeat's game library/)
    const file = library.fileName() ?? ''
    fillBundle(bundle)
    write(path.join(bundle, 'dayofdefeat', file), 'ours')
    const { args, options } = plan(made, root, bundle)
    assert.match(args.join(' '), /-game dod\b.*\+maxplayers 20 \+map dod_anzio$/)
    assert.equal(options.cwd, root)
    assert.equal(fs.readFileSync(path.join(root, 'dod/dlls', file), 'utf8'), 'ours')
    const config = fs.readFileSync(path.join(root, 'dod/server.cfg'), 'utf8').split('\n')
    for (const line of ['hostname "Anzio Beach"', ...ruleCvars(made.rules, made.mode)])
      assert.ok(config.includes(line), line)
    for (const map of ALL_MAPS)
      assert.equal(fs.readFileSync(path.join(root, 'dod', cycleFile(map)), 'utf8').trim(), map)
    // Valve's own say what each map allows: ours in their place would open classes a map has no room for.
    assert.ok(!fs.existsSync(path.join(root, 'dod/dod_anzio.cfg')))
  }
)

test(
  'Team Deathmatch and Realism bring their plugin, with its rules in amxx.cfg, and need AMX Mod X',
  { skip: !build || !supported },
  () => {
    for (const [mode, plugin] of [
      ['dodtdm', 'nostalgia_dodtdm'],
      ['dodrealism', 'nostalgia_realism']
    ] as const) {
      const { root, bundle } = withAmxx()
      const made = defaults(mode)
      prepare(root, bundle, made)
      const read = (file: string) => fs.readFileSync(path.join(root, 'dod/addons/amxmodx/configs', file), 'utf8')
      assert.ok(read('plugins.ini').split('\n').includes(`${plugin}.amxx`))
      assert.equal(read('amxx.cfg').includes('nostalgia_kill_limit 100'), mode === 'dodtdm')
      const off = { ...made, amxx: { ...made.amxx, enabled: false } }
      assert.throws(() => prepare(root, bundle, off), /needs AMX Mod X/)
    }
  }
)

test('a save reaches a running server through its console: only what changed', () => {
  const { run } = running()
  const { rules } = run.settings
  const next = settings({ name: 'New name', rules: { ...rules, classes: { ...rules.classes, rockets: 1 } } })
  assert.deepEqual(configure(run, next, false), [
    'hostname "New name"',
    'mp_limitalliesbazooka 1',
    'mp_limitbritpiat 1',
    'mp_limitaxispschreck 1'
  ])
})

test('a map change goes to a map the game has, and a map that ends without a rotation plays again', () => {
  const folder = gameFolder(['dod_anzio', 'dod_kalt'])
  const { run, sent } = running({ folder })
  assert.equal(changeMap(run, 'dod_kalt'), 'changelevel dod_kalt')
  assert.throws(() => changeMap(run, 'dod_flash'), /has no dod_flash/)
  assert.throws(() => changeMap(run, 'crossfire'), /Choose a map this server offers/)
  run.map = 'dod_kalt'
  online(run, undefined)
  assert.deepEqual(sent, [`mapcyclefile ${cycleFile('dod_kalt')}`])
})

test("the chat knows the game's two teams", () => {
  const line = (team: string) => `"Ann<4><STEAM_0:1:2><${team}>" say_team "to the church"`
  assert.deepEqual(readLog(line('Allies')), { from: 'player', name: 'Ann', text: 'to the church', team: 'Allies' })
  assert.equal((readLog(line('Axis')) as { team?: string }).team, 'Axis')
})

test("the server is told from another game's on its port, and has a play page of its own and the site's", () => {
  const reply = Buffer.from('\xff\xff\xff\xffI1Anzio\0dod_anzio\0dod\0Day of Defeat\0\0\0\x03\x10\x01', 'latin1')
  assert.equal(parseInfo(reply, 'dod')?.map, 'dod_anzio')
  assert.equal(parseInfo(reply, 'valve'), undefined)
  assert.deepEqual([webMod('dod'), siteMod('dod')], ['dod', 'dod'])
  assert.deepEqual([webMod('valve'), siteMod('valve')], ['valve', 'valve'])
})
