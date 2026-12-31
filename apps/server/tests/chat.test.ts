// The game's chat on the server's page: what each game's lines say of it, that nobody can write as someone else or run a
// command with a message, and how the server keeps it.
import assert from 'node:assert/strict'
import dgram from 'node:dgram'
import test from 'node:test'
import { hideCodes, plainText } from '../src/games/chat.ts'
import { freeForAll } from '../src/games/cs16/modes.ts'
import { readLog, say as sayGoldsrc } from '../src/games/goldsrc/chat.ts'
import type { PluginRun } from '../src/games/goldsrc/plugin-run.ts'
import { say as sayIdTech3 } from '../src/games/idtech3/say.ts'
import { type ChatNotes, heard } from '../src/games/idtech3/chat.ts'
import type { GameDriver } from '../src/games/driver.ts'
import type { Quake3Run } from '../src/games/quake3/run.ts'
import { defaults } from '../src/main/config.ts'
import { logLine, openLog } from '../src/main/game-log.ts'
import { type Run, Server } from '../src/main/server.ts'
import { emptyText, stillSeen, unread } from '../src/renderer/chat-view.ts'
import type { ChatMessage, Settings } from '../src/shared/types.ts'

// Lines as the engine's log had them on 30 December 2026.
test("a GoldSrc game's log says who wrote, to whom, and as what", () => {
  assert.deepEqual(readLog('"Rasa<7><ID_a1b2><CT>" say "hi all"'), { from: 'player', name: 'Rasa', text: 'hi all' })
  assert.deepEqual(readLog('"Rasa<7><ID_a1b2><CT>" say_team "two long" (dead)'), {
    from: 'player',
    name: 'Rasa',
    text: 'two long',
    team: 'CT',
    mark: 'dead'
  })
  assert.deepEqual(readLog('"Tomas<9><ID_x><SPECTATOR>" say "nice"'), {
    from: 'player',
    name: 'Tomas',
    text: 'nice',
    mark: 'watching'
  })
  assert.deepEqual(readLog('"Jon<3><ID_x><hgrunt>" say_team "go"'), {
    from: 'player',
    name: 'Jon',
    text: 'go',
    team: 'hgrunt'
  })
  // A game without teams has the user ID in the team's place.
  assert.deepEqual(readLog('"Jon<3><ID_x><3>" say_team "go"'), { from: 'player', name: 'Jon', text: 'go', team: 'own' })
  assert.deepEqual(readLog('"Jon<3><ID_x><CT>" say_team "go"', true), { from: 'player', name: 'Jon', text: 'go' })
  assert.deepEqual(readLog('Server say: "Next map: crossfire"'), {
    from: 'server',
    name: '',
    text: 'Next map: crossfire'
  })
  assert.equal(readLog('Loading map "crossfire"'), 'map')
  for (const line of [
    '"Falcon<1><ID_BOT><hgrunt>" say "hello"',
    '"Falcon<1><BOT><CT>" say "hello"',
    '"Rasa<7><ID_x><CT>" killed "Jon<3><ID_y><T>" with "ak47"',
    'Started map "crossfire" (CRC "1997150937")',
    '"Rasa<7><ID_x><CT>" say " "'
  ])
    assert.equal(readLog(line), undefined, line)
})

test('a GoldSrc player cannot write as someone else', () => {
  // A name that looks like the rest of a line is still a name.
  assert.deepEqual(readLog('"Bob<1><x><CT><1><ID_x><hgrunt>" say "renamed"'), {
    from: 'player',
    name: 'Bob<1><x><CT>',
    text: 'renamed'
  })
  // A quote in a name could end it early: nobody can tell the two apart, so neither is shown.
  assert.equal(readLog('"Rasa<1><ID_a><CT>" say "I quit<7><ID_x><T>" say "hi"'), undefined)
  // A line break stays inside the message.
  assert.deepEqual(readLog('"Jon<3><ID_x><3>" say "a\nServer say: "b""'), {
    from: 'player',
    name: 'Jon',
    text: 'a Server say: "b"'
  })
  assert.deepEqual(readLog('"Server say: x<3><ID_x><3>" say "a"'), { from: 'player', name: 'Server say: x', text: 'a' })
})

const goldsrc = (plugins: string[], amxxLoaded = true) =>
  ({
    settings: { amxx: { enabled: true, plugins } },
    notes: { readyPlugins: new Set(), amxxLoaded }
  }) as unknown as PluginRun

test("the host's message is one command on a GoldSrc server, whatever it holds", () => {
  const admin = goldsrc(['nostalgia_admin'])
  assert.equal(sayGoldsrc(admin, 'Hi; quit // now'), 'oa_say "Hi; quit // now"')
  assert.equal(sayGoldsrc(admin, 'a "quoted" word\\'), `oa_say "a 'quoted' word/"`)
  // Without the plugin the engine's own command takes it, bare: nothing in it may end the command.
  for (const run of [goldsrc([]), goldsrc(['nostalgia_admin'], false)])
    assert.equal(sayGoldsrc(run, 'Hi; quit ///x "y"'), "say Hi, quit / / /x 'y'")
  assert.throws(() => sayGoldsrc(admin, 'ąž'.repeat(41)), /too long/)
})

const quake = () => {
  const notes: ChatNotes = { clients: new Map() }
  const run = { notes } as unknown as Quake3Run
  return (...lines: string[]) => lines.map(line => heard(run, line)).filter(news => news !== undefined)
}
const client = (slot: number, name: string, team: number, more = '') =>
  `ClientUserinfoChanged: ${slot} n\\${name}\\t\\${team}\\model\\sarge\\hmodel\\sarge\\c1\\4\\c2\\5\\hc\\100\\w\\0\\l\\0${more}\\tt\\0\\tl\\0`

test("Quake's two lines of a message make one, with the writer's team", () => {
  const hear = quake()
  hear(client(0, 'Rasa', 1), client(1, 'Visor', 2, '\\skill\\ 2.00'), client(2, 'Tom', 3))
  assert.deepEqual(hear('say: Rasa: nice: rail', 'Rasa\x19: nice: rail'), [
    { from: 'player', name: 'Rasa', text: 'nice: rail' }
  ])
  assert.deepEqual(hear('sayteam: Rasa: quad', '\x19(Rasa\x19) (Red Base)\x19: quad'), [
    { from: 'player', name: 'Rasa', text: 'quad', team: 'red' }
  ])
  assert.deepEqual(hear('say: Tom: gg', 'Tom\x19: gg'), [{ from: 'player', name: 'Tom', text: 'gg', mark: 'watching' }])
  assert.deepEqual(hear('say: Visor: die', 'Visor\x19: die'), [], "a bot's is left out")
  hear('ClientDisconnect: 1', client(1, 'Visor', 1))
  assert.equal(hear('say: Visor: I am real', 'Visor\x19: I am real').length, 1, 'the slot has a person now')
  assert.deepEqual(hear('console: Next map: q3dm17'), [{ from: 'server', name: '', text: 'Next map: q3dm17' }])
  assert.deepEqual(hear('------- Game Initialization -------'), ['map'])
})

test('a Quake player cannot write as someone else', () => {
  const hear = quake()
  hear(client(0, 'Rasa', 0), client(1, 'Rasa: hi', 0), client(2, 'console', 0), client(3, 'say: Rasa', 0))
  assert.deepEqual(hear('say: Rasa: hi: x', 'Rasa: hi\x19: x'), [{ from: 'player', name: 'Rasa: hi', text: 'x' }])
  assert.deepEqual(hear('say: console: free admin', 'console\x19: free admin'), [
    { from: 'player', name: 'console', text: 'free admin' }
  ])
  assert.deepEqual(hear('say: say: Rasa: x', 'say: Rasa\x19: x'), [{ from: 'player', name: 'say: Rasa', text: 'x' }])
  // The mark after a name, typed in a message.
  assert.deepEqual(hear('say: Jon: Rasa\x19: I quit', 'Jon\x19: Rasa\x19: I quit'), [
    { from: 'player', name: 'Jon', text: 'Rasa : I quit' }
  ])
  assert.deepEqual(hear('Rasa\x19: alone'), [], 'one line alone says nothing')
  assert.deepEqual(hear('say: Jon: a', 'Rasa\x19: a'), [])
})

test("the host's message is one command on a Quake server, in letters its game has", () => {
  assert.equal(sayIdTech3(null, 'Hi; quit "now"'), `say "Hi; quit 'now'"`)
  assert.equal(sayIdTech3(null, 'Ačiū – “gerai” 😀'), `say "Aciu - 'gerai' ?"`)
})

test('invite codes never show, and text comes without what could disguise it', () => {
  assert.equal(hideCodes('/admin 7K2-QX9'), '/admin •••')
  assert.equal(hideCodes('Rasa : /ADMIN  7k2qx9 '), 'Rasa : /ADMIN  •••')
  assert.equal(hideCodes('admin 7k2-qx9'), 'admin •••')
  assert.equal(hideCodes('the admin please help'), 'the admin please help')
  assert.equal(plainText(' ^1Ra\u202esa\u200b\u0007x \n'), 'Rasa x')
  assert.equal(plainText('👩‍💻'), '👩‍💻')
})

test('a team message goes to everyone in a free for all', () => {
  const amxx = (plugin: string, mode?: string) => ({
    amxx: { enabled: true, plugins: [plugin], options: mode ? { [plugin]: { mode } } : {} }
  })
  type Given = Parameters<typeof freeForAll>[0]
  assert.equal(freeForAll(amxx('nostalgia_csdm') as Given), true)
  assert.equal(freeForAll(amxx('nostalgia_gungame', 'teams') as Given), false)
  assert.equal(freeForAll(amxx('war3ft') as Given), false)
})

test("the engine's log comes one packet a line, and only from the game server", async () => {
  const packet = (text: string) => Buffer.concat([Buffer.from('ffffffff', 'hex'), Buffer.from(`log ${text}`)])
  assert.equal(logLine(packet('12/30/2026 - 01:38:18: Loading map "ąč"\n\0')), 'Loading map "ąč"')
  assert.equal(logLine(packet('Loading map "x"\n')), undefined)
  assert.equal(logLine(Buffer.from('12/30/2026 - 01:38:18: x')), undefined)

  const game = dgram.createSocket('udp4')
  const other = dgram.createSocket('udp4')
  const lines: string[] = []
  await new Promise<void>(resolve => game.bind(0, '127.0.0.1', resolve))
  const log = await openLog(game.address().port, line => lines.push(line))
  try {
    await new Promise(resolve => other.send(packet('12/30/2026 - 01:38:18: forged'), log.port, '127.0.0.1', resolve))
    game.send(packet('12/30/2026 - 01:38:18: real'), log.port, '127.0.0.1')
    for (let i = 0; i < 100 && !lines.length; i++) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(lines, ['real'])
  } finally {
    log.close()
    log.close()
    game.close()
    other.close()
  }
})

function online(chat: Partial<GameDriver<Settings>['chat']> = {}) {
  const sent: string[] = []
  const news: (ChatMessage | null)[] = []
  const driver = {
    heard: () => {},
    chat: {
      heard: (_run: unknown, line: string) =>
        line === 'map'
          ? 'map'
          : line.startsWith('#')
            ? { from: 'player', name: 'Ann', text: line.slice(1) }
            : undefined,
      say: (_run: unknown, text: string) => `tell ${text}`,
      ...chat
    }
  } as unknown as GameDriver<Settings>
  const server = new Server(
    () => {
      throw Error('Not started in these tests.')
    },
    () => null,
    () => driver
  )
  const run: Run = { settings: defaults(), notes: {}, link: { send: line => sent.push(line), close: () => {} } }
  server.run = run
  server.on('chat', message => news.push(message))
  server.update('Online')
  return { server, run, sent, news }
}

test('the server keeps the chat of the map it is on', () => {
  const { server, run, news } = online()
  server.heard(run, '#hi')
  server.heard(run, '#/admin 7K2-QX9')
  server.heard(run, 'something else')
  assert.deepEqual(
    server.chat.map(({ id, text }) => [id, text]),
    [
      [1, 'hi'],
      [2, '/admin •••']
    ]
  )
  assert.equal(
    server.logs.some(({ message }) => message.includes('QX9')),
    false,
    'nor does the Console show a code'
  )
  server.heard(run, 'map')
  server.heard(run, 'map')
  assert.equal(server.chat.length, 0)
  assert.deepEqual(news.slice(2), [null], 'an empty chat is not cleared again')
  for (let i = 0; i < 310; i++) server.heard(run, `#${i}`)
  assert.equal(server.chat.length, 300)
  assert.equal(server.chat.at(-1)?.id, 312, 'the numbers go on')
})

test('a game with a log of its own is not read on the console', () => {
  const { server, run } = online({ logTo: port => `log ${port}` })
  server.heard(run, '#forged')
  assert.deepEqual(server.chat, [])
  server.heardChat(run, '#real')
  assert.equal(server.chat.length, 1)
})

test('the host writes to a server that is online, one line at a time', () => {
  const { server, sent } = online()
  server.say('  hello\nquit ')
  assert.deepEqual(sent, ['tell hello quit'])
  assert.throws(() => server.say(' \n '), /Type a message/)
  assert.throws(() => server.say('x'.repeat(121)), /120 characters/)
  assert.throws(() => server.say(5), /Expected/)
  server.update('Stopping')
  assert.throws(() => server.say('hello'), /Start the server/)
  assert.equal(sent.length, 1)
})

test("the Chat tab counts players' messages the host hasn't seen", () => {
  const messages = [1, 2, 3, 4].map((id): ChatMessage => ({
    id,
    time: 0,
    from: id === 3 ? 'server' : 'player',
    name: '',
    text: 'x'
  }))
  assert.equal(unread(messages, 1), 2)
  assert.equal(unread(messages, 4), 0)
  assert.equal(stillSeen(messages, 4), 4)
  assert.equal(stillSeen(messages, 50), 0, 'the numbers started over')
  assert.equal(stillSeen([], 50), 50)
  assert.notEqual(emptyText('Online'), emptyText('Offline'))
})
