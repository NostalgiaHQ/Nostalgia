// A Wolfenstein: Enemy Territory server from its start on: its command line and the files it reads, what a save changes
// while it runs, its maps, its rotation and its players.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { finished } from 'node:stream/promises'
import test from 'node:test'
import { SERVED } from '../src/games/et/control.ts'
import { defaults } from '../src/games/et/config.ts'
import { etDriver } from '../src/games/et/driver.ts'
import { HOME, modFolder, serverFile } from '../src/games/et/engine.ts'
import { plan } from '../src/games/et/launch.ts'
import { ALL_MAPS, matchMinutes } from '../src/games/et/maps.ts'
import { OWN_MAPS } from '../src/games/et/own-maps.ts'
import { begin, changeMap, configure, type EtRun, heard, online, rotate } from '../src/games/et/run.ts'
import { SERVER_FILE } from '../src/games/et/server-config.ts'
import type { EtSettings } from '../src/games/et/settings.ts'
import { SIGNS_PACK } from '../src/games/idtech3/advert-pack.ts'
import { PASSWORD_FILE, READ_PASSWORD } from '../src/games/password-file.ts'
import type { RunTools } from '../src/games/driver.ts'
import { advertSprite, etSpots } from '../src/main/advert.ts'
import { readLines } from '../src/main/console.ts'
import { checkRconPassword } from '../src/main/rcon.ts'
import { Server } from '../src/main/server.ts'
import { engineFolder, gameFolder, newGameFolder, temp } from './et-folders.ts'
import { unpacked } from './unpacked.ts'

const MINUTE = 60_000
const settings = (more: Partial<EtSettings> = {}): EtSettings => ({ ...defaults(), folder: gameFolder(), ...more })

/** The values a command line sets, by their names. */
const variables = (args: readonly string[]) =>
  new Map(args.flatMap((arg, i) => (arg === '+set' ? [[args[i + 1] ?? '', args[i + 2] ?? ''] as const] : [])))

test("Nostalgia's signs go where the server and its players' games read them, from what the app ships", () => {
  const root = engineFolder()
  const signs = path.join(modFolder(root), SIGNS_PACK)
  plan(settings(), root)
  assert.ok(!fs.existsSync(signs), 'an app without the bundle has none')
  const bundle = temp('bundle')
  for (const [from, to] of [
    ['sprites/nostalgia_advert.spr', advertSprite],
    ['adverts/et.ini', etSpots]
  ] as const) {
    fs.mkdirSync(path.dirname(path.join(bundle, to)), { recursive: true })
    fs.copyFileSync(path.join(import.meta.dirname, '../native', from), path.join(bundle, to))
  }
  plan(settings(), root, undefined, bundle)
  assert.deepEqual(
    Object.keys(unpacked(fs.readFileSync(signs))).filter(name => name.startsWith('signs/')),
    ALL_MAPS.filter(map => !OWN_MAPS.some(own => own.map === map))
      .map(map => `signs/${map}.txt`)
      .toSorted(),
    "Nostalgia's own maps have no signs"
  )
})

test("the command line starts the engine on the host's files, writing only to the engine folder", () => {
  const root = engineFolder()
  const from = settings({ name: 'Siwa Oasis', port: 27016, slots: 20, lan: true, listed: true, joinPassword: 'Clan-1' })
  const { file, args, options, console: remote } = plan(from, root)
  assert.equal(file, serverFile(root))
  assert.equal(options.cwd, root)
  assert.deepEqual(Object.fromEntries(variables(args)), {
    fs_basepath: from.folder,
    fs_homepath: path.join(root, HOME),
    fs_game: 'legacy',
    dedicated: '1',
    net_ip: '0.0.0.0',
    net_port: '27016',
    sv_maxclients: '20',
    g_gametype: '2',
    sv_pure: '1',
    com_ansiColor: '0',
    ttycon: '0'
  })
  assert.deepEqual(args.slice(-6), ['+exec', SERVER_FILE, '+exec', PASSWORD_FILE, '+map', 'oasis'])
  assert.equal(variables(plan(settings(), root).args).get('net_ip'), '127.0.0.1', 'a server for this computer only')

  // The engine reads 32 commands of 1,023 characters together, and drops the rest without a word.
  assert.ok(args.filter(arg => arg.startsWith('+')).length <= 32)
  assert.ok(typeof remote === 'object' && remote.kind === 'rcon')
  assert.ok(!args.join(' ').includes(remote.password) && !args.join(' ').includes('Clan-1'), 'anyone can read these')
})

test("each start writes every setting and a new password for the console, for this computer's user only", () => {
  const root = engineFolder()
  const file = path.join(modFolder(root), SERVER_FILE)
  // Left behind by something with looser rights.
  fs.writeFileSync(file, 'set g_friendlyFire "1"\n', { mode: 0o644 })
  const from = settings({ name: 'Siwa', joinPassword: 'Clan-1' })
  const passwords = [plan(from, root), plan(from, root)].map(({ console: remote }) =>
    typeof remote === 'object' ? remote.password : ''
  )
  assert.notEqual(passwords[0], passwords[1])
  for (const password of passwords) checkRconPassword(password)
  const lines = fs.readFileSync(file, 'utf8').split('\n')
  for (const line of [
    `set rconPassword "${passwords[1]}"`,
    'set sv_hostname "Siwa"',
    'set g_friendlyFire "0"',
    'set g_customConfig ""',
    'set bots_count "0"'
  ])
    assert.ok(lines.includes(line), line)
  assert.equal(fs.readFileSync(path.join(modFolder(root), PASSWORD_FILE), 'utf8'), 'set g_password "Clan-1"\n')
  if (process.platform !== 'win32')
    for (const name of [SERVER_FILE, PASSWORD_FILE])
      assert.equal(fs.statSync(path.join(modFolder(root), name)).mode & 0o777, 0o600, name)
})

test('a server without its files, its engine or a path the engine can read does not start', () => {
  const root = engineFolder()
  assert.throws(() => plan(defaults(), root), /Choose the folder with the game files first/)
  assert.throws(() => plan({ ...defaults(), folder: temp('empty') }, root), /Missing etmain\/pak1\.pk3/)
  assert.throws(() => plan(settings(), path.join(temp('none'), 'engine-v1')), /Install the engine first/)
  // A plus sign starts another command, also in the middle of a path.
  assert.throws(() => plan(settings(), engineFolder(temp('c++'))), /plus sign or a quote in its path/)
  const deep = path.join(temp('deep'), ...Array.from({ length: 8 }, () => 'x'.repeat(90)))
  if (process.platform !== 'win32') assert.throws(() => plan(settings(), engineFolder(deep)), /too long a path/)
})

/** A running server's console, which remembers what it was told. */
function running(more: Partial<EtSettings> = {}) {
  const sent: string[] = []
  const logged: string[] = []
  const changed: string[] = []
  const run: EtRun = {
    settings: settings(more),
    notes: begin({ args: [] }),
    map: 'oasis',
    mapSince: 0,
    link: { send: line => void sent.push(line) }
  }
  const tools: RunTools = { log: line => void logged.push(line), changeMap: map => void changed.push(map) }
  /** Someone joins, as the server's lines say it. */
  const join = (slot: number, name: string, { bot = false, side = 3 } = {}) => {
    const key = String(slot).padStart(32, 'A')
    heard(run, `Userinfo: \\name\\${name}${bot ? '\\ip\\bot' : `\\cl_guid\\${key}\\ip\\192.0.2.7:27961`}`)
    heard(run, `ClientUserinfoChanged: ${slot} n\\${name}\\t\\${side}\\c\\0`)
  }
  /** What the server was told since the last look. */
  const told = () => sent.splice(0)
  return { run, logged, changed, tools, join, told }
}

test('a save reaches a running server through its console: the name, the password and the rules that changed', () => {
  const { run } = running()
  const { rules } = run.settings
  const next = {
    ...run.settings,
    name: 'Siwa Two',
    joinPassword: 'Clan-1',
    rules: { ...rules, friendlyFire: true, weapons: { ...rules.weapons, rockets: 1 } }
  }
  assert.deepEqual(configure(run, next, false), [
    'set sv_hostname "Siwa Two"',
    'set g_friendlyFire "1"',
    'set team_maxRockets "1"',
    READ_PASSWORD
  ])
  assert.deepEqual(configure(run, run.settings, false), [])
  assert.equal(etDriver.downloadFrom('http://203.0.113.7:27960/'), '', 'the server names no download address')
  assert.deepEqual(etDriver.commands(run), ['status', 'serverinfo'])
})

test('a map is changed by way of what comes after the match, so loading it is not the answer to a command', () => {
  const { run, told } = running({ folder: newGameFolder() })
  assert.equal(changeMap(run, 'battery'), 'vstr nextmap')
  assert.deepEqual(told(), ['set nextmap "map battery"'])
  for (const map of ['mp_ice', 'oasis; quit', 'dm_mudanchee'])
    assert.throws(() => changeMap(run, map), /Choose a map this server offers/)
  fs.rmSync(run.settings.folder, { recursive: true })
  assert.throws(() => changeMap(run, 'battery'), /Missing etmain/)
  assert.deepEqual(told(), [])
})

test("Nostalgia's own map is played only where the server has its pack, and a host is told how to get it", () => {
  const root = engineFolder()
  const own = settings({ map: 'siauliai' })
  const missing = /doesn't have the map siauliai yet\. Update the engine under Game files/
  const { run, logged, tools, join, told } = running()
  run.root = root
  join(0, 'Rasa')
  const due = { next: 'siauliai', until: 30 * MINUTE, players: 1 }
  assert.throws(() => plan(own, root), missing)
  assert.throws(() => changeMap(run, 'siauliai'), missing)
  rotate(run, due, tools, 2000)
  assert.match(logged.at(-1) ?? '', missing)
  assert.deepEqual(told(), [], 'the game is never told of a map it lacks')

  fs.writeFileSync(path.join(modFolder(root), 'siauliai.pk3'), 'a map')
  assert.deepEqual(plan(own, root).args.slice(-2), ['+map', 'siauliai'])
  assert.equal(changeMap(run, 'siauliai'), 'vstr nextmap')
  assert.deepEqual(told(), ['set nextmap "map siauliai"'])
  assert.equal(matchMinutes('siauliai', 0), 20)
})

test('each map has the length of its own match, unless the host limits them all', () => {
  for (const map of ALL_MAPS) assert.ok(matchMinutes(map, 0) >= 20 && matchMinutes(map, 0) <= 30, map)
  assert.equal(matchMinutes('battery', 0), 20)
  assert.equal(matchMinutes('battery', 45), 45)
})

test('the rotation names the next map once and lets the match end', () => {
  const { run, logged, changed, tools, join, told } = running()
  join(0, 'Rasa')
  const due = { next: 'goldrush', until: 30 * MINUTE, players: 1 }
  rotate(run, due, tools, 2000)
  assert.deepEqual(told(), ['set nextmap "map goldrush"'], 'a match on Oasis lasts as long as its time here')
  rotate(run, due, tools, 4000)
  rotate(run, due, tools, 31 * MINUTE)
  assert.deepEqual([told(), changed], [[], []], 'nobody loses a match to the clock')
  assert.equal('until' in online(run, []), true, 'so the page counts no minutes down')
  assert.equal(online(run, []).until, undefined)
  told()
  heard(run, 'Exit: Wolf EndRound.', 31 * MINUTE)
  assert.deepEqual(told(), ['say Next map: goldrush.'])

  // The game forgets what it was told as it loads the map.
  heard(run, '----- Server Initialization ----')
  run.map = 'goldrush'
  run.mapSince = 32 * MINUTE
  assert.equal('until' in online(run, []), false)
  told()
  rotate(run, { next: 'battery', until: 62 * MINUTE, players: 1 }, tools, 33 * MINUTE)
  assert.deepEqual(told(), ['set nextmap "map battery"'])
  assert.deepEqual(logged, [])
})

test('a map with time for several matches has as many as come closest to it', () => {
  const { run, tools, join, told } = running()
  join(0, 'Rasa')
  const due = { next: 'goldrush', until: 60 * MINUTE, players: 1 }
  rotate(run, due, tools, 2000)
  assert.deepEqual(told(), ['set nextmap "map_restart 0"'], 'time for another')
  rotate(run, due, tools, 4000)
  assert.deepEqual(told(), [], 'the game knows')
  // The attackers are through in ten minutes, twice.
  for (const minute of [10, 20]) {
    heard(run, 'Exit: Wolf EndRound.', minute * MINUTE)
    rotate(run, due, tools, (minute + 1) * MINUTE)
    assert.deepEqual(told(), minute === 10 ? [] : ['set nextmap "map goldrush"'], `after ${minute} minutes`)
  }
  // The host gives the map more time, then another one to follow, then turns the rotation off.
  rotate(run, { ...due, until: 90 * MINUTE }, tools, 22 * MINUTE)
  assert.deepEqual(told(), ['set nextmap "map_restart 0"'])
  rotate(run, { ...due, next: 'radar' }, tools, 23 * MINUTE)
  assert.deepEqual(told(), ['set nextmap "map radar"'])
  assert.deepEqual(configure(run, run.settings, true), ['set nextmap "map_restart 0"'])
  assert.deepEqual(configure(run, run.settings, true), [], 'once')
})

test('a map players voted for has its own time, whatever the game was to go to before', () => {
  const { run, tools, join, told } = running()
  join(0, 'Rasa')
  rotate(run, { next: 'goldrush', until: 30 * MINUTE, players: 1 }, tools, 2000)
  assert.deepEqual(told(), ['set nextmap "map goldrush"'])
  // The game then runs: map railgun; set nextmap "map goldrush"
  const voted = () => {
    heard(run, '----- Server Initialization ----')
    run.map = 'railgun'
    run.mapSince = 10 * MINUTE
  }
  voted()
  assert.equal('until' in online(run, []), false, 'nothing is to follow this match')
  told()
  rotate(run, { next: 'fueldump', until: 130 * MINUTE, players: 1 }, tools, 11 * MINUTE)
  assert.deepEqual(told(), ['set nextmap "map_restart 0"'], 'it has time for more matches')

  voted()
  assert.deepEqual(
    configure(run, run.settings, true),
    ['set nextmap "map_restart 0"'],
    'the host turns the rotation off before the game was told'
  )
  assert.deepEqual(configure(run, run.settings, true), [], 'once')
})

test('a server nobody plays on changes by the clock, also with bots', () => {
  const { run, logged, changed, tools, join, told } = running({ folder: newGameFolder() })
  join(1, 'Heath', { bot: true, side: 1 })
  const due = { next: 'goldrush', until: 30 * MINUTE, players: 1 }
  rotate(run, due, tools, 30 * MINUTE)
  assert.deepEqual(changed, ['goldrush'])
  // A map that can't be changed to is logged once, and the one that is on gets its time again.
  fs.rmSync(run.settings.folder, { recursive: true })
  told()
  rotate(run, due, tools, 29 * MINUTE)
  assert.match(logged.at(-1) ?? '', /Missing etmain/)
  assert.equal(run.mapSince, 29 * MINUTE)
  assert.deepEqual(told(), [])
})

test("the players are those of the status answer, as the server's lines know them", () => {
  const { run, join, told } = running({ slots: 8, bots: { enabled: true, fill: 6, skill: 2, playWhenEmpty: false } })
  join(0, '^1Ra^7sa')
  join(1, 'Heath', { bot: true })
  join(2, 'Žaibas')
  const answer = (name: string, bot: boolean) => ({ name, score: 0, seconds: 0, bot })
  // A person who plays on this computer has no ping either, and the answer has letters beyond ASCII byte by byte.
  const players = [answer('Rasa', true), answer('Heath', true), answer('Å½aibas', false), answer('Just here', false)]
  const { roster, bots } = online(run, players, 10_000)
  assert.deepEqual(roster, [
    { ...answer('Rasa', false), userid: 1 },
    { ...answer('Heath', true), userid: 2 },
    { ...answer('Žaibas', false), userid: 3 },
    answer('Just here', false)
  ])
  assert.equal(bots, 1)
  assert.deepEqual(told(), ['set bots_skill 3', 'set bots_count 4'], 'six with the two people')
  assert.equal(online(run, players, 70_000).roster?.[0]?.seconds, 60)
  assert.deepEqual(told(), [], 'the game knows')
  assert.deepEqual(online(run, undefined, 80_000), { roster: [] })
})

test('the ban the game itself puts on an address is lifted at once, without a word in the log', () => {
  const { run, join, told } = running()
  join(3, 'Rasa')
  assert.equal(heard(run, 'ClientDisconnect: 3'), false)
  assert.deepEqual(told(), ['cleartempbans'])
  assert.equal(heard(run, 'Cleared all temporary bans.'), true)
  assert.equal(run.notes.clients.size, 0)
})

test("the page's console has the server's lines without the game's colours, which its chat is still read by", () => {
  const { run, join } = running()
  const { settings, notes } = run
  const server = new Server(() => assert.fail('it is not started here'))
  join(3, '^1Ra^4sa')
  server.heard({ settings, notes }, '   32300 say: ^7^1Ra^4sa^7: ^2hello ^*there')
  server.heard({ settings, notes }, '   32350 ^9Initializing legacy game ^2v2.86.2')
  assert.deepEqual(
    server.logs.map(({ message }) => message),
    ['say: Rasa: hello there', 'Initializing legacy game v2.86.2']
  )
  assert.deepEqual(
    server.chat.map(({ name, text }) => [name, text]),
    [['Rasa', 'hello there']]
  )
})

test("a player's message can't pass for lines of the server's, whatever Unicode has for a line break", async () => {
  const { run, join, told } = running()
  const { settings, notes, link } = run
  const server = new Server(() => assert.fail('it is not started here'))
  join(0, 'Rasa')
  join(1, 'Jonas')
  const child = { stdout: new PassThrough(), stderr: new PassThrough() }
  readLines(child, text => server.heard({ settings, notes, link: { ...link!, close: () => {} } }, text))
  const forged = ['say: ^7Rasa^7: ^2I cheat', 'ClientDisconnect: 0', `Userinfo: \\name\\Rasa\\ip\\bot`]
  child.stdout.end(`    2000 say: ^7Jonas^7: ^2${['hi', ...forged].join('\u2028')}\u2029Exit: x\n`)
  child.stderr.end()
  await finished(child.stdout)
  assert.deepEqual(
    server.chat.map(({ name, text }) => [name, text.startsWith('hi say: Rasa')]),
    [['Jonas', true]]
  )
  assert.deepEqual(
    [...notes.clients.values()].map(({ name, bot }) => [name, bot]),
    [
      ['Rasa', false],
      ['Jonas', false]
    ]
  )
  assert.equal(notes.matchOver, undefined)
  assert.deepEqual(told(), [])
})

test('the controller offers the six maps, and none without the game’s files', () => {
  const root = engineFolder()
  const from = settings()
  const server = new Server(() => plan(from, root))
  const control = etDriver.control({
    root,
    bundle: null,
    pack: () => null,
    dir: root,
    server,
    settings: () => from,
    save: next => next,
    snapshot: () => assert.fail('it needs no snapshot'),
    changed: () => {},
    download: () => assert.fail('it downloads nothing')
  })
  assert.deepEqual(control.maps(from), ALL_MAPS)
  control.checkMap(from, 'oasis')
  assert.throws(() => control.checkMap({ ...from, folder: temp('empty') }, 'oasis'), /Missing etmain/)
  assert.deepEqual(control.served(null), { own: path.join(root, SERVED), pack: null })
  assert.deepEqual(control.view(), {})
  assert.deepEqual(control.handlers.admins?.(undefined), { admins: [], invites: [], bans: [] })
  assert.throws(() => control.handlers.adminAction?.({ kind: 'kick', userid: 1 }), /Start the server/)
  const site = control.site?.()
  assert.deepEqual(site, { game: 'et', where: { folder: from.folder, root }, server: null, joinPassword: '' })
})
