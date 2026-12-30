// Day of Defeat's servers: their settings, what starts them, and what they are told while they run.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { defaults, validate } from '../src/games/dod/config.ts'
import { checkData, hasGameData, mapsIn } from '../src/games/dod/game-folder.ts'
import { dod } from '../src/games/dod/game.ts'
import { plan } from '../src/games/dod/launch.ts'
import { library } from '../src/games/dod/library.ts'
import { ALL_MAPS } from '../src/games/dod/maps.ts'
import { CLASS_STEPS, formatClass, formatMinutes, ROLES, ruleCvars, stepThrough } from '../src/games/dod/options.ts'
import { begin, changeMap, commands, configure, type DodRun, online } from '../src/games/dod/run.ts'
import type { DodSettings } from '../src/games/dod/settings.ts'
import { downloadGame } from '../src/games/dod/steam.ts'
import { readLog } from '../src/games/goldsrc/chat.ts'
import { cycleFile } from '../src/games/goldsrc/map-cycle.ts'
import { parseInfo } from '../src/games/goldsrc/query.ts'
import { build } from '../src/main/runtime.ts'
import { filesOf, gameOfMode, withMode } from '../src/shared/games.ts'
import { webMod } from '../src/web/play.ts'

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

// The bundle has none for the game: a server that asked for them would not start.
test('plugins and bots stay off, whatever a page or a file asks for', () => {
  const asked = { amxx: { enabled: true, plugins: ['votekick'] }, bots: { enabled: true, fill: 9 }, localAdmin: true }
  const { amxx, bots, localAdmin } = validate({ ...defaults(), ...asked })
  assert.deepEqual([amxx.enabled, amxx.plugins, bots.enabled, localAdmin], [false, [], false, false])
  for (const section of ['plugins', 'admins', 'bots']) assert.ok(!(dod.sections as readonly string[]).includes(section))
})

test('each rule is the console variable the game reads', () => {
  const { rules } = defaults()
  const lines = ruleCvars({ ...rules, friendlyFire: true, classes: { ...rules.classes, snipers: 1, rockets: 0 } })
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
  assert.ok(!lines.some(line => /garand|carbine|axiskar|k43|britlight/.test(line)), 'riflemen have no limit')
  const classes = ROLES.flatMap(role => role.classes)
  assert.equal(new Set(classes).size, classes.length, 'each class has one role')
})

test('the Rules section walks the limits in words, with no limit at the top', () => {
  assert.equal(stepThrough(CLASS_STEPS, 10, 1), -1)
  assert.equal(stepThrough(CLASS_STEPS, -1, 1), -1)
  assert.equal(stepThrough(CLASS_STEPS, -1, -1), 10)
  assert.equal(stepThrough(CLASS_STEPS, 7, -1), 6, 'from between two of them')
  assert.equal(stepThrough(CLASS_STEPS, 0, -1), 0)
  assert.deepEqual([-1, 0, 2].map(formatClass), ['No limit', 'None', '2 of each'])
  assert.deepEqual([0, 20].map(formatMinutes), ['No limit', '20 min'])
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
  { skip: !build },
  () => {
    const root = temp('root')
    const bundle = temp('bundle')
    const made = settings({ folder: gameFolder(), name: 'Anzio Beach', slots: 20, port: 27020 })
    assert.throws(() => plan(made, root, bundle), /Install the engine first/)
    write(path.join(root, build?.[2] ?? ''))
    write(path.join(root, 'cstrike', 'dlls', build?.[3] ?? ''))
    assert.throws(() => plan(made, root, bundle), /lacks Day of Defeat's game library/)
    const file = library.fileName() ?? ''
    write(path.join(bundle, 'dayofdefeat', file), 'ours')
    const { args, options } = plan(made, root, bundle)
    assert.match(args.join(' '), /-game dod\b.*\+maxplayers 20 \+map dod_anzio$/)
    assert.equal(options.cwd, root)
    assert.equal(fs.readFileSync(path.join(root, 'dod/dlls', file), 'utf8'), 'ours')
    const config = fs.readFileSync(path.join(root, 'dod/server.cfg'), 'utf8').split('\n')
    for (const line of ['hostname "Anzio Beach"', ...ruleCvars(made.rules)]) assert.ok(config.includes(line), line)
    for (const map of ALL_MAPS)
      assert.equal(fs.readFileSync(path.join(root, 'dod', cycleFile(map)), 'utf8').trim(), map)
    // Valve's own say what each map allows: ours in their place would open classes a map has no room for.
    assert.ok(!fs.existsSync(path.join(root, 'dod/dod_anzio.cfg')))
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
  assert.deepEqual(commands(run), ['status'], 'no plugin is there to ask')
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

test("the server is told from another game's on its port, and offers no play page while browsers have no client for it", () => {
  const reply = Buffer.from('\xff\xff\xff\xffI1Anzio\0dod_anzio\0dod\0Day of Defeat\0\0\0\x03\x10\x01', 'latin1')
  assert.equal(parseInfo(reply, 'dod')?.map, 'dod_anzio')
  assert.equal(parseInfo(reply, 'valve'), undefined)
  assert.equal(webMod('dod'), undefined)
  assert.equal(webMod('valve'), 'valve')
})
