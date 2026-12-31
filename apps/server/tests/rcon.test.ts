// A server's console over id Tech 3's rcon (main/rcon.ts), against a server that behaves as the game's does: it takes
// packets in order, answers each command with at least one packet and prints a line for it on its own output.
import assert from 'node:assert/strict'
import dgram from 'node:dgram'
import { once } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import test, { type TestContext } from 'node:test'
import type { GameDriver, Launch } from '../src/games/driver.ts'
import { query } from '../src/games/idtech3/query.ts'
import { say } from '../src/games/idtech3/say.ts'
import { defaults } from '../src/main/config.ts'
import type { ConsoleLink } from '../src/main/console.ts'
import { driverOf } from '../src/main/games.ts'
import { answerLines, checkRconPassword, rconLink } from '../src/main/rcon.ts'
import { Server } from '../src/main/server.ts'
import type { Settings } from '../src/shared/types.ts'

const PASSWORD = 'f00dfeedf00dfeedf00dfeed'
/** How long the links here wait for a sign, in milliseconds. */
const WAIT = 60

/** Waits until `check` holds, or fails after `ms`. */
async function until(check: () => boolean, ms = 4000): Promise<void> {
  for (const end = Date.now() + ms; !check(); await delay(10)) if (Date.now() > end) assert.fail('timed out')
}

/** A UDP port on loopback that nothing holds. */
async function freeUdpPort(): Promise<number> {
  const socket = dgram.createSocket('udp4').bind(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  await new Promise<void>(resolve => socket.close(() => resolve()))
  return port
}

type Fake = {
  port: number
  /** The commands it took, in order. */
  got: string[]
  /** How often it was asked whether it is there. */
  asked: number
  /** The line it prints for each command it takes. */
  receipts: string[]
  /** How many of the next commands get lost. */
  lose: number
  /** Reads all packets and throws them away, as the game does before its first map. */
  deaf: boolean
  /** Holds packets back, as while it loads a map, then takes them all in order. */
  busy(on: boolean): void
}

/** The game's side of the console. `answers` gives what a command prints, in packets; null sends no answer at all. */
async function fakeServer(
  t: TestContext,
  answers: (command: string) => (string | Buffer)[] | null = () => [''],
  password = PASSWORD,
  port = 0
): Promise<Fake> {
  const socket = dgram.createSocket('udp4')
  t.after(() => socket.close())
  let held: [Buffer, dgram.RemoteInfo][] | undefined
  const fake: Fake = {
    port: 0,
    got: [],
    asked: 0,
    receipts: [],
    lose: 0,
    deaf: false,
    busy(on) {
      const before = held
      held = on ? [] : undefined
      for (const packet of before ?? []) take(...packet)
    }
  }
  function take(packet: Buffer, from: dgram.RemoteInfo): void {
    if (fake.deaf) return
    if (held) return void held.push([packet, from])
    assert.equal(packet.readInt32LE(0), -1)
    const text = packet.toString('utf8', 4)
    const answer = (body: string | Buffer) =>
      socket.send(Buffer.concat([Buffer.alloc(4, 255), Buffer.from(body)]), from.port, from.address)
    if (text === 'getinfo') {
      fake.asked++
      return answer('infoResponse\n\\mapname\\oasis')
    }
    if (fake.lose > 0) return void fake.lose--
    const [, tried, command = ''] = /^rcon (\S+) (.*)$/s.exec(text) ?? []
    if (tried !== password) return answer('print\nBad rconpassword\n')
    fake.got.push(command)
    fake.receipts.push(`Rcon from 127.0.0.1:${from.port}: ${command.split(' ')[0]}`)
    for (const each of answers(command) ?? []) answer(Buffer.concat([Buffer.from('print\n'), Buffer.from(each)]))
  }
  socket.on('message', take)
  socket.bind(port, '127.0.0.1')
  await once(socket, 'listening')
  fake.port = socket.address().port
  return fake
}

/** A link to a server on this port, with what it printed and reported. */
function connect(t: TestContext, port: number): { link: ConsoleLink; lines: string[]; errors: string[] } {
  const lines: string[] = []
  const errors: string[] = []
  const link = rconLink(
    { port, password: PASSWORD, line: text => lines.push(text), report: message => errors.push(message) },
    WAIT
  )
  // An open socket would keep the test process running.
  t.after(() => link.close())
  return { link, lines, errors }
}

test('commands go to the server one after the other, and what they print comes back as lines', async t => {
  const server = await fakeServer(t, command =>
    command === 'status' ? ['map: oasis\nnum score ', 'ping name\n  0     5   40 Rasa\n', '\n'] : ['']
  )
  const { link, lines, errors } = connect(t, server.port)
  const commands = ['set sv_hostname "Žalgiris"', 'status', 'map battery', 'say "one; two"']
  for (const command of commands) link.send(command)
  await until(() => server.got.length === 4)
  assert.deepEqual(server.got, commands)
  await until(() => lines.length === 4)
  assert.deepEqual(lines, ['map: oasis', 'num score ping name', '  0     5   40 Rasa', ''])
  await delay(WAIT * 3)
  assert.equal(server.got.length, 4, 'a command that was answered is not sent again')
  assert.deepEqual(errors, [])
})

test('an answer cut by the server ends its line, and an unfinished one does not wait for ever', async () => {
  const lines: string[] = []
  const answer = answerLines(text => lines.push(text), 20)
  // 239 letters is all a packet holds: the rest of the line and its end are gone.
  const long = 'Userinfo: '.padEnd(239, 'x')
  answer.add(Buffer.from(long))
  answer.add(Buffer.from('ClientUserinfoChanged: 0 n\\Rasa\n'))
  assert.deepEqual(lines, [long, 'ClientUserinfoChanged: 0 n\\Rasa'])
  answer.add(Buffer.from('J\xf8rgen', 'latin1'))
  assert.equal(lines.length, 2)
  await until(() => lines.length === 3)
  assert.equal(lines[2], 'Jørgen')
  answer.add(Buffer.from('the last words'))
  answer.end()
  assert.equal(lines[3], 'the last words')
})

test('a lost command is sent again, and one the server is slow to take is not', async t => {
  const server = await fakeServer(t)
  const { link, errors } = connect(t, server.port)
  server.lose = 2
  link.send('say "hello"')
  link.send('set nextmap "map radar"')
  await until(() => server.got.length === 2)
  assert.deepEqual(server.got, ['say "hello"', 'set nextmap "map radar"'], 'they still go in order')
  assert.ok(server.asked >= 2, 'each loss was made certain first')

  server.got.length = 0
  server.busy(true)
  link.send('map railgun')
  link.send('clientkick 3 -1')
  await delay(WAIT * 5)
  assert.deepEqual(server.got, [])
  server.busy(false)
  await until(() => server.got.includes('clientkick 3 -1'))
  await delay(WAIT * 3)
  assert.deepEqual(server.got, ['map railgun', 'clientkick 3 -1'])
  assert.deepEqual(errors, [])
})

test("the server's own line for a command says it has it, and is kept out of the page", async t => {
  let own: boolean | undefined
  const server = await fakeServer(t, command => {
    if (command !== 'map broken') return ['']
    own = link.own?.(server.receipts[0] ?? '')
    return null
  })
  const { link, errors } = connect(t, server.port)
  link.send('map broken')
  await until(() => own === true)
  await delay(WAIT * 4)
  assert.deepEqual(server.got, ['map broken'], 'it ran, if without an answer, so it does not run again')
  link.send('say "on we go"')
  await until(() => server.got.length === 2)
  assert.deepEqual(errors, [])

  // Another program that knows the password is something a host should see, and so is what a player writes.
  assert.equal(link.own?.('Rcon from 127.0.0.1:1: quit'), false)
  assert.equal(link.own?.('Rcon from 203.0.113.7:27960: quit'), false)
  assert.equal(link.own?.(`say: ^7Rasa^7: ^2${server.receipts[0]}`), false)
})

test('a command waits for a server that is only starting', async t => {
  const port = await freeUdpPort()
  const { link, errors } = connect(t, port)
  link.send('set bots_count 6')
  link.send('set bots_skill 3')
  await delay(WAIT * 2)
  const server = await fakeServer(t, undefined, PASSWORD, port)
  server.deaf = true
  await delay(WAIT * 3)
  server.deaf = false
  await until(() => server.got.includes('set bots_skill 3'))
  assert.deepEqual(server.got, ['set bots_count 6', 'set bots_skill 3'])
  assert.deepEqual(errors, [])
})

test('a command the server cannot take is reported, without its text or the password', async t => {
  const server = await fakeServer(t)
  const { link, errors } = connect(t, server.port)
  link.send(`set g_password "${'x'.repeat(1000)}"`)
  assert.deepEqual(errors, ['The command set g_password is too long for the server.'])
  server.lose = 5
  link.send('set g_password "secret"')
  link.send('map oasis')
  await until(() => server.got.includes('map oasis'))
  assert.deepEqual(errors.slice(1), ['The server did not take the command set g_password.'])
  assert.ok(!server.got.includes('set g_password "secret"'))
})

test('a server with another password is reported once', async t => {
  const server = await fakeServer(t, undefined, 'someone-elses-password')
  const { link, lines, errors } = connect(t, server.port)
  link.send('map oasis')
  link.send('map radar')
  await until(() => errors.length > 0)
  await delay(WAIT * 2)
  assert.deepEqual(errors, ['The server takes no commands: its console has another password. Restart it.'])
  assert.deepEqual(lines, [])
  for (const wrong of ['', 'short', 'two words of a password', `quoted"${PASSWORD}`])
    assert.throws(
      () => checkRconPassword(wrong),
      (error: Error) => wrong === '' || !error.message.includes(wrong)
    )
  assert.doesNotThrow(() => checkRconPassword(PASSWORD))
})

test('quit goes after the commands that wait, at once, and until the link is closed', async t => {
  const server = await fakeServer(t)
  const { link } = connect(t, server.port)
  server.busy(true)
  link.send('map oasis')
  link.send('set sv_hostname "Last"')
  await delay(WAIT)
  link.close('quit')
  link.send('say "too late"')
  await delay(WAIT * 2)
  server.busy(false)
  assert.deepEqual(server.got.slice(0, 3), ['map oasis', 'set sv_hostname "Last"', 'quit'])
  assert.ok(!server.got.includes('say "too late"'))

  const heard = server.got.length
  await until(() => server.got.length > heard)
  link.close()
  await delay(WAIT)
  const last = server.got.length
  await delay(WAIT * 2)
  assert.equal(server.got.length, last, 'a closed link is silent')
})

// The game's server, as far as the console goes: it prints the time in front of its lines and nothing for `say`.
const game = `
const dgram = require('node:dgram')
const [port, password, slow] = process.argv.slice(1)
const print = line => process.stderr.write(String(Date.now() % 100000).padStart(8) + ' ' + line + '\\n')
print('rconPassword is ' + password)
const socket = dgram.createSocket('udp4')
const head = Buffer.alloc(4, 255)
socket.on('message', (packet, from) => {
  const answer = text => socket.send(Buffer.concat([head, Buffer.from(text)]), from.port, from.address)
  const text = packet.toString('utf8', 4)
  if (text.startsWith('getstatus')) return answer('statusResponse\\n\\\\sv_hostname\\\\Field\\\\mapname\\\\oasis\\\\sv_maxclients\\\\8\\n')
  const start = 'rcon ' + password + ' '
  if (!text.startsWith(start)) return answer('print\\nBad rconpassword\\n')
  const command = text.slice(start.length)
  print('Rcon from 127.0.0.1:' + from.port + ': ' + command.split(' ')[0])
  if (command === 'quit') return setTimeout(() => process.exit(0), Number(slow))
  answer('print\\n' + (command === 'status' ? '1 player\\nRasa\\n' : ''))
})
socket.bind(Number(port), '127.0.0.1')
process.stdin.on('data', () => print('something came to standard input'))
setTimeout(() => process.exit(2), 20000)
`

/** A server that runs `game`, whose game's driver has `extra`. */
async function start(t: TestContext, slow: number, extra: Partial<GameDriver<Settings>> = {}): Promise<Server> {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-rcon-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const port = await freeUdpPort()
  const launch: Launch = {
    file: process.execPath,
    args: ['-e', game, '--', String(port), PASSWORD, String(slow)],
    options: { cwd, env: process.env },
    console: { kind: 'rcon', password: PASSWORD }
  }
  const driver: GameDriver<Settings> = {
    ...driverOf('quake3'),
    query,
    begin: () => ({ clients: new Map(), seen: new Map() }),
    chat: { heard: () => undefined, say, silent: true },
    heard: (_run, line) => line.startsWith('hidden'),
    online: () => ({}),
    commands: () => ['status'],
    plainLine: line => line.replace(/^ *\d+ /, ''),
    ...extra
  }
  const server = new Server(
    () => launch,
    () => null,
    () => driver
  )
  t.after(() => server.stop())
  await server.start({ ...defaults(), port, lan: false, map: 'oasis' })
  await until(() => server.state.status === 'Online', 8000)
  return server
}

test('a server with a remote console shows its output and answers, and nothing of the console itself', async t => {
  const server = await start(t, 0)
  const output = () => server.logs.filter(entry => entry.level === 'output').map(entry => entry.message)
  assert.deepEqual(output(), ['rconPassword is •••'], 'the time is off, and the password with it')
  server.command('status')
  await until(() => output().length === 3)
  // An answer has no time in front, so the number there stays.
  assert.deepEqual(output().slice(1), ['1 player', 'Rasa'])

  // The server prints nothing of what the host says: the chat has it as it is sent, in the letters players see.
  server.say('Labas, „visi“!')
  server.command('say typed')
  server.console().send('say Next map: radar, in 30 seconds.')
  assert.deepEqual(
    server.chat.map(({ from, text }) => [from, text]),
    [
      ['server', "Labas, 'visi'!"],
      ['server', 'typed'],
      ['server', 'Next map: radar, in 30 seconds.']
    ]
  )
  await server.stop()
  assert.equal(server.state.status, 'Offline')
  assert.equal(server.run, null)
  assert.deepEqual(output().slice(3), [], 'the lines that tell of commands are left out')
  assert.ok(!JSON.stringify(server.logs).includes(PASSWORD))
  assert.ok(!server.logs.some(entry => entry.level === 'error'))
})

test('a game says how long its server may take to stop, or it gets two seconds', async t => {
  const stopped = async (extra: Partial<GameDriver<Settings>>): Promise<NodeJS.Signals | null | undefined> => {
    const server = await start(t, 1000, extra)
    const child = server.run?.child
    await server.stop()
    return child?.signalCode
  }
  assert.deepEqual(await Promise.all([stopped({}), stopped({ stopLimit: 200 })]), [null, 'SIGKILL'])
})

test('a server is not started with a console password that could be guessed', async () => {
  const server = new Server(
    () => ({
      file: process.execPath,
      args: [],
      options: { cwd: '.', env: {} },
      console: { kind: 'rcon', password: 'x' }
    }),
    () => null,
    () => ({ ...driverOf('quake3'), begin: () => ({}) })
  )
  await server.start({ ...defaults(), port: 0 })
  assert.equal(server.state.status, 'Failed')
  assert.match(server.state.error ?? '', /needs a long password/)
})
