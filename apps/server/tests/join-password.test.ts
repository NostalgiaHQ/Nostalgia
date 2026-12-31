// A server's join password: how it reaches each engine, who may ask whether one is right, and that it stays out of the
// log, the command line and everything players and the site get.
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import type http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { joinCheckRequest } from '../../../packages/protocol/src/joinPassword.ts'
import { cs16Driver } from '../src/games/cs16/driver.ts'
import * as cs16Launch from '../src/games/cs16/launch.ts'
import { heardStatus, parseRow, type StatusNotes, statusRoster } from '../src/games/goldsrc/status-roster.ts'
import { dodDriver } from '../src/games/dod/driver.ts'
import { etDriver } from '../src/games/et/driver.ts'
import { playServer as etPlayServer } from '../src/games/et/play.ts'
import { openArenaDriver } from '../src/games/openarena/driver.ts'
import { hldmDriver } from '../src/games/hldm/driver.ts'
import { PASSWORD_FILE, READ_PASSWORD } from '../src/games/password-file.ts'
import { playServer as quake3PlayServer } from '../src/games/quake3/play.ts'
import { quake3Driver } from '../src/games/quake3/driver.ts'
import { defaults, validate } from '../src/main/config.ts'
import { createController } from '../src/main/controller.ts'
import { newSettings } from '../src/main/fleet.ts'
import { listenOnGamePort } from '../src/main/game-port.ts'
import { createJoinCheck, FORGIVEN_MS, GUESSES } from '../src/main/join-check.ts'
import { statusOf } from '../src/main/registry.ts'
import { contentOf, type SiteState } from '../src/main/site-content.ts'
import type { CommonSettings } from '../src/shared/types.ts'
import { createWebServer, type FleetBackend, type ServerBackend } from '../src/web/http.ts'
import { type PlayHost, playServer } from '../src/web/play.ts'

const PASSWORD = 'Clan-Night7'

function folder(t: TestContext): string {
  const made = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-password-'))
  t.after(() => fs.rmSync(made, { recursive: true, force: true }))
  return made
}

test('settings take a password every game can read, and those saved before there were any have none', () => {
  assert.equal(validate({ ...defaults(), joinPassword: PASSWORD }).joinPassword, PASSWORD)
  const { joinPassword: _none, ...old } = defaults()
  assert.equal(validate(old).joinPassword, '')
  for (const bad of ['abc', 'two words', 'quote"d', 'a;quit', 'None', 1234, ['abcd']])
    assert.throws(() => validate({ ...defaults(), joinPassword: bad }), /password/i, String(bad))
})

test("a new server made from another doesn't take its password", () => {
  const draft = { name: 'Copy', mode: 'classic', port: 27017, slots: 10 } as const
  assert.equal(newSettings({ ...defaults(), joinPassword: PASSWORD }, draft).joinPassword, '')
})

test('each engine reads the password from a file only this user can read, and its console is only told to', t => {
  const root = folder(t)
  const games = [
    ['cs16', cs16Driver, 'classic', 'cstrike', 'sv_password'],
    ['hldm', hldmDriver, 'hlffa', 'valve', 'sv_password'],
    ['dod', dodDriver, 'dodobj', 'dod', 'sv_password'],
    ['openarena', openArenaDriver, 'oaffa', 'home/baseoa', 'set g_password'],
    ['quake3', quake3Driver, 'q3ffa', 'home/baseq3', 'set g_password'],
    ['et', etDriver, 'etobj', 'home/legacy', 'set g_password']
  ] as const
  for (const [game, driver, mode, own, variable] of games) {
    const dir = path.join(root, game, own)
    fs.mkdirSync(dir, { recursive: true })
    const file = path.join(dir, PASSWORD_FILE)
    // Left behind by something with looser rights.
    fs.writeFileSync(file, 'old', { mode: 0o644 })
    const before = { ...defaults(mode), amxx: { enabled: false } }
    const next = { ...before, joinPassword: PASSWORD }
    driver.refresh(path.join(root, game), next as never)
    assert.equal(fs.readFileSync(file, 'utf8'), `${variable} "${PASSWORD}"\n`)
    if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)

    const run = { settings: before, notes: driver.begin({ args: [] } as never) }
    const lines = driver.configure(run as never, next as never, false)
    assert.deepEqual(lines, [READ_PASSWORD], game)
    assert.deepEqual(driver.configure({ ...run, settings: next } as never, next as never, false), [], game)

    // Taken off again, the file says so: the engine keeps the last one otherwise.
    driver.refresh(path.join(root, game), before as never)
    assert.equal(fs.readFileSync(file, 'utf8'), `${variable} ""\n`)
  }
  cs16Launch.writeConfig(path.join(root, 'cs16'), { ...cs16Driver.defaults('classic'), joinPassword: PASSWORD })
  const config = fs.readFileSync(path.join(root, 'cs16/cstrike/server.cfg'), 'utf8')
  assert.ok(config.split('\n').includes(READ_PASSWORD), 'each new map reads it again')
  assert.ok(!config.includes(PASSWORD))
})

test('guesses run out for one address and come back with time; the right password never counts', () => {
  let now = 1_000_000
  let password = PASSWORD
  const check = createJoinCheck(
    () => password,
    () => now
  )
  for (let i = 0; i < 20; i++) assert.deepEqual(check(PASSWORD, 'a'), { ok: true })
  for (let i = 0; i < GUESSES; i++) assert.deepEqual(check('clan-night7', 'a'), { ok: false })
  assert.deepEqual(check(PASSWORD, 'a'), { ok: false, wait: true }, 'nor is a right one told apart then')
  assert.deepEqual(check(PASSWORD, 'b'), { ok: true }, 'someone else is not held up')
  now += FORGIVEN_MS
  assert.deepEqual(check('wrong', 'a'), { ok: false })
  assert.deepEqual(check('wrong', 'a'), { ok: false, wait: true })
  now += GUESSES * FORGIVEN_MS
  assert.deepEqual(check(PASSWORD, 'a'), { ok: true })
  for (const typed of [undefined, null, 5, '', {}]) assert.equal(check(typed, 'c').ok, false)
  password = ''
  assert.deepEqual(check('anything', 'a'), { ok: true }, 'a server without one lets anyone in')
})

test('a flood of addresses shares one count once the table is full, and gives its room back', () => {
  let now = 0
  const check = createJoinCheck(
    () => PASSWORD,
    () => now
  )
  for (let i = 0; i < 4096; i++) check('wrong', `10.${i}`)
  for (let i = 0; i < GUESSES; i++) assert.deepEqual(check('wrong', `11.${i}`), { ok: false })
  assert.deepEqual(check('wrong', '12.1'), { ok: false, wait: true })
  now += GUESSES * FORGIVEN_MS
  assert.deepEqual(check('wrong', '12.1'), { ok: false })
})

const listen = (server: http.Server): Promise<number> =>
  new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port)))

async function post(url: string, body: string, headers: Record<string, string> = {}) {
  const reply = await fetch(url, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json', Connection: 'close', ...headers }
  })
  return { code: reply.status, body: (await reply.json()) as unknown }
}

test("the game client asks on the services port, under the server's own game port", async t => {
  const handlers = { status: () => undefined, file: () => undefined, joinCheck: createJoinCheck(() => PASSWORD) }
  const server = await listenOnGamePort(0, new Map([[27015, handlers]]), '127.0.0.1')
  t.after(() => server.close())
  const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}/servers/`
  const url = `${at}27015/nostalgia/join-password`
  assert.deepEqual(await post(url, JSON.stringify({ password: PASSWORD })), { code: 200, body: { ok: true } })
  assert.deepEqual(await post(url, JSON.stringify({ password: 'wrong' })), { code: 200, body: { ok: false } })
  assert.equal((await post(`${at}27016/nostalgia/join-password`, '{}')).code, 404)
  assert.equal((await post(url, 'not json')).code, 400)
  assert.equal((await post(url, JSON.stringify({ password: 'x'.repeat(5000) }))).code, 400)
  assert.equal((await post(url, '{}', { 'Content-Type': 'text/plain' })).code, 415, 'what another site could send')
  assert.equal((await fetch(url, { headers: { Connection: 'close' } })).status, 405)
})

test("the container's play page asks without the control page's sign-in, and only from its own address", async t => {
  const ui = folder(t)
  const play: PlayHost = { request: (_req, res) => res.end(), joinCheck: createJoinCheck(() => PASSWORD) }
  const backend: ServerBackend = { handlers: {} as ServerBackend['handlers'], server: new EventEmitter() }
  const fleet: FleetBackend = {
    handlers: {} as FleetBackend['handlers'],
    events: new EventEmitter(),
    server: id => (id === 1 ? backend : undefined),
    first: () => 1
  }
  const locked = { access: () => undefined } as never
  const server = createWebServer(fleet, ui, () => play, locked)
  t.after(() => server.close())
  const url = `http://127.0.0.1:${await listen(server)}/servers/1/play/join-password`
  assert.deepEqual(await post(url, JSON.stringify({ password: PASSWORD })), { code: 200, body: { ok: true } })
  assert.deepEqual(await post(url, JSON.stringify({ password: 'wrong' })), { code: 200, body: { ok: false } })
  assert.equal((await post(url, '{}', { Origin: 'https://elsewhere.example' })).code, 403)
})

test("the site's page asks over its connection, each player's address counted apart", async () => {
  const state: SiteState = {
    game: 'quake3',
    where: { folder: '', root: '', edition: 'demo', playerFiles: 'server' },
    server: null,
    joinPassword: PASSWORD
  }
  const content = contentOf(() => state)
  const ask = async (typed: string, address: string) => {
    const [name = '', query = ''] = joinCheckRequest(typed).split('?')
    const reply = await content(name, '?' + query, address)
    return reply.kind === 'json' ? reply.body : reply.kind
  }
  assert.deepEqual(await ask(PASSWORD, 'a'), { ok: true })
  for (let i = 0; i < GUESSES; i++) assert.deepEqual(await ask('wrong', 'a'), { ok: false })
  assert.deepEqual(await ask('wrong', 'a'), { ok: false, wait: true })
  assert.deepEqual(await ask(PASSWORD, 'b'), { ok: true })
  await content.close()
})

test('the public parts of a server say that it has a password, never which', () => {
  const state = { status: 'Online', map: 'de_dust2' } as const
  const open = defaults()
  const locked = { ...open, joinPassword: PASSWORD }
  assert.equal(statusOf(state, locked, 'dev')?.locked, true)
  assert.ok(!('locked' in (statusOf(state, open, 'dev') ?? {})), 'the list hears of it only when there is one')
  assert.equal(playServer({ state, settings: locked })?.locked, true)
  assert.equal(playServer({ state, settings: open })?.locked, false)
  const arena = { ...quake3Driver.defaults('q3ffa'), joinPassword: PASSWORD }
  const shown = [
    statusOf(state, locked, 'dev'),
    playServer({ state, settings: locked }),
    quake3PlayServer({ state, settings: arena, edition: 'demo' }),
    etPlayServer({ state, settings: { ...etDriver.defaults('etobj'), joinPassword: PASSWORD } })
  ]
  assert.equal(quake3PlayServer({ state, settings: arena, edition: 'demo' })?.locked, true)
  assert.ok(!JSON.stringify(shown).includes(PASSWORD))
})

test('saving a password while the server runs sends no trace of it to its console or log', t => {
  const dir = folder(t)
  const root = path.join(dir, 'engine')
  const file = path.join(dir, 'server.json')
  fs.writeFileSync(file, JSON.stringify(quake3Driver.defaults('q3ffa')))
  const controller = createController({ root, file, bundle: null, hasTray: false })
  const sent: string[] = []
  const settings = controller.settings()
  controller.server.run = {
    settings,
    notes: quake3Driver.begin({ args: [] } as never),
    child: {} as never,
    link: { send: line => void sent.push(line), close: () => {} }
  }
  controller.server.state = { status: 'Online', map: settings.map }
  assert.equal(controller.joinCheck('anything', 'a').ok, true)
  controller.handlers.save({ ...settings, joinPassword: PASSWORD })
  assert.ok(sent.includes(READ_PASSWORD))
  assert.ok(!JSON.stringify([sent, controller.server.logs]).includes(PASSWORD))
  assert.equal(controller.joinCheck('anything', 'a').ok, false, 'at once')
  assert.equal(controller.joinCheck(PASSWORD, 'a').ok, true)
  controller.server.run = null
})

test("the players of a server with a password come from its console's status", () => {
  const sent: string[] = []
  const settings = { ...defaults(), joinPassword: PASSWORD } as CommonSettings
  const run = { settings, notes: {} as StatusNotes, link: { send: (line: string) => void sent.push(line) } }
  assert.equal(heardStatus(run, 'hostname:  Clan'), false, "a host's own question is the host's to read")
  assert.equal(statusRoster(run, 1000), undefined)
  statusRoster(run, 3000)
  assert.deepEqual(sent, ['status'], 'asked once until it answers')
  assert.equal(heardStatus(run, 'Ann joined'), false)
  assert.equal(heardStatus(run, 'Note: XRcon command: status'), true)
  for (const line of [
    'hostname:  Clan',
    'version :  49/0.22 5012 insecure (10)',
    'map     :  de_dust2 at: 0 x, 0 y, 0 z',
    'players :  3 active (8 max)',
    '',
    '#      name userid uniqueid frag time ping loss adr',
    '# 1    "Ann" 1 4f1c9c0b   7 01:05   24    0 192.0.2.7:27005',
    '# 2 "[N] "quoted" #2" 2 UNKNOWN  -1  1:02:03    5    3 127.0.0.1:50000',
    '#10    "Bot" 12 BOT  10 00:09    0    0',
    '3 users'
  ])
    assert.equal(heardStatus(run, line), true, line)
  assert.equal(heardStatus(run, 'Ann left'), false)
  assert.deepEqual(statusRoster(run, 4000), [
    { name: 'Ann', score: 7, seconds: 65 },
    { name: '[N] "quoted" #2', score: -1, seconds: 3723 },
    { name: 'Bot', score: 10, seconds: 9 }
  ])
  assert.equal(sent.length, 2)
  statusRoster(run, 11000)
  assert.equal(sent.length, 3, 'a question lost to a map change is asked again')
  run.settings = { ...settings, joinPassword: '' }
  assert.equal(statusRoster(run, 12000), undefined)
  assert.equal(heardStatus(run, 'hostname:  Clan'), false)
  assert.equal(parseRow('#      name userid uniqueid frag time ping loss adr'), undefined)
})
