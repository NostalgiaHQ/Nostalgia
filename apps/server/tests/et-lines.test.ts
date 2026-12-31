// What a Wolfenstein: Enemy Territory server prints: the time in front, the lines nobody may read, who is on, and the
// chat. The lines are from real servers, with made-up names, keys, passwords and addresses.
import assert from 'node:assert/strict'
import test from 'node:test'
import { sha256 } from '../src/games/admin-entries.ts'
import { heard, say, silent } from '../src/games/et/chat.ts'
import { follow, isSecret, newRoster, plainLine } from '../src/games/et/lines.ts'

const KEY = '0123456789ABCDEF0123456789ABCDEF'
const OTHER_KEY = 'FEDCBA9876543210FEDCBA9876543210'
const BROWSER = 'made-up_browser_key-22'

/** What a player's game sends, as the server prints it. */
const info = (name: string, { key = KEY, extra = '', ip = '192.0.2.7:50144' } = {}) =>
  `Userinfo: \\cg_etVersion\\ET Legacy v2.86.2-12 emscripten-wasm\\cg_uinfo\\15 0 125\\cg_allowGeoIP\\1` +
  `\\g_password\\hunter22${extra}\\cl_guid\\${key}\\cl_wwwDownload\\1\\name\\${name}\\snaps\\20\\rate\\90000\\ip\\${ip}`
const botInfo = (name: string) => `Userinfo: \\name\\${name}\\rate\\25000\\snaps\\20\\ip\\bot`
const changed = (slot: number, name: string, side = 3) =>
  `ClientUserinfoChanged: ${slot} n\\${name}\\t\\${side}\\c\\0\\lc\\0\\r\\0\\m\\0000000\\s\\0000000\\dn\\-1\\u\\255`

/** A server's roster, and what its lines did. */
function server() {
  const roster = newRoster()
  const says = (...lines: string[]) => lines.map(line => follow(roster, line))
  const joins = (slot: number, name: string, side = 3, more: Parameters<typeof info>[1] = {}) =>
    says(info(name, more), changed(slot, name, side))[1]
  const botJoins = (slot: number, name: string, side = 1) => says(botInfo(name), changed(slot, name, side))[1]
  const chat = (...lines: string[]) =>
    lines.flatMap(line => (follow(roster, line).hidden ? [] : (heard({ notes: roster }, line) ?? [])))
  return { roster, says, joins, botJoins, chat, on: (slot: number) => roster.clients.get(slot) }
}

test("the server's time comes off a line, and only the time", () => {
  assert.equal(plainLine('       0 Server: oasis'), 'Server: oasis')
  assert.equal(plainLine('    5450 ------- Game Initialization -------'), '------- Game Initialization -------')
  assert.equal(plainLine('   32600 say: ^7Rasa^7: ^2hello there'), 'say: ^7Rasa^7: ^2hello there')
  assert.equal(plainLine('99999999 ClientBegin: 0'), 'ClientBegin: 0')
  assert.equal(plainLine('1879048192 ClientBegin: 0'), 'ClientBegin: 0', 'after three weeks')
  assert.equal(plainLine('    5450    12 bots'), '   12 bots', 'once')
  // The remote console's answers and what goes on from the line before have none.
  assert.equal(plainLine('  0     0   50 Rasa'), '  0     0   50 Rasa')
  assert.equal(plainLine('12 players'), '12 players')
  assert.equal(plainLine('ClientBegin: 0'), 'ClientBegin: 0')
  assert.equal(plainLine('    5450'), '    5450')
  assert.equal(plainLine(''), '')
})

test('a line with what a player’s game sent is hidden, long or with colours, and with the time or without', () => {
  const secret = [
    info('Rasa'),
    info('^1Ra^7sa'),
    `^7${info('Rasa')}`,
    `^1 ^7${info('Rasa')}`,
    info('Rasa', { extra: `\\_oa\\${BROWSER}\\password\\slot-word` }),
    info('Rasa', { extra: `\\note\\${'x'.repeat(5000)}` }),
    info('say: ^7Jonas^7: ^2hi'),
    info('Rasa', { key: 'unknown' }),
    botInfo('Heath'),
    plainLine(`    4850 ${info('Rasa')}`),
    `    4850 ${info('Rasa')}`,
    `ClientBegin: 0 ${info('Rasa')}`,
    `${changed(0, 'Rasa')}${info('Rasa')}`
  ]
  for (const line of secret) assert.equal(isSecret(line), true, line.slice(0, 80))
})

test('a line that was cut is hidden wherever the cut is, and so is the rest of it', () => {
  const line = info('Rasa', { extra: `\\_oa\\${BROWSER}\\password\\slot-word` })
  for (let at = 'Userinfo: '.length; at <= line.length; at++) {
    assert.equal(isSecret(line.slice(0, at)), true, line.slice(0, at))
    const rest = line.slice(at)
    // The end of the address alone says nothing of whose it is.
    if (at < line.lastIndexOf('\\ip\\')) assert.equal(isSecret(rest), true, rest)
  }
})

test('the lines that turn someone away hide the key they tell', () => {
  for (const line of [
    `ClientUserinfoChanged: client 3 hacking cl_guid, old=${KEY}, new=${OTHER_KEY}`,
    `ClientUserinfoChanged: client 3 kicked for long name in config string old=${KEY}, new=RasaRasaRasa`,
    `EnforceMaxLives-GUID: ${KEY}`,
    `EnforceMaxLives-GUID: ${KEY.toLowerCase()}`
  ])
    assert.equal(isSecret(line), true, line)
})

test('everything else shows, also what players say and call themselves', () => {
  for (const line of [
    'Server: oasis',
    'InitGame: \\c0\\-1\\c1\\-1\\w5\\10\\m\\0\\sv_maxRate\\0\\gamename\\legacy\\mapname\\oasis\\protocol\\84',
    'Client 0 connecting with 50 challenge ping',
    'Writing session file session/client00.json',
    'ClientConnect: 0',
    changed(0, 'Rasa'),
    changed(0, 'ip'),
    changed(0, 'password'),
    changed(0, KEY),
    'broadcast: print "^7Rasa^7 entered the game\\n"',
    'bots: 1 is Heath, level 3, allies, Engineer',
    'WeaponStats: 1 0 0 0',
    'Rcon from 127.0.0.1:58592: status',
    `git ${'0a'.repeat(20)}`,
    'say: ^7Rasa^7: ^2type Userinfo: \\name\\x\\ip\\y',
    '^7Rasa^7: ^2type Userinfo: \\name\\x\\ip\\y',
    '^7(Rasa^7): ^5my \\password\\ is long',
    `sayteam: ^7Rasa^7: ^5${KEY}`,
    ''
  ])
    assert.equal(isSecret(line), false, line)
})

test('a person is on from the line that names them, with their side and the key a ban has', () => {
  const { joins, on, roster, says } = server()
  const joined = joins(0, 'Rasa')
  assert.deepEqual(joined, {
    hidden: false,
    joined: { slot: 0, userid: 1, name: 'Rasa', side: 'SPEC', bot: false, key: { match: 'id', value: sha256(KEY) } }
  })
  assert.equal(joins(0, 'Rasa', 2)?.joined, undefined, 'the same visit')
  assert.deepEqual([on(0)?.side, on(0)?.userid], ['Allies', 1])
  joins(0, '^1Rasa', 1)
  assert.deepEqual([on(0)?.name, on(0)?.side], ['^1Rasa', 'Axis'])
  assert.deepEqual(says('ClientDisconnect: 0'), [{ hidden: false, left: 0 }])
  assert.equal(roster.clients.size, 0)
  assert.equal(joins(0, 'Rasa')?.joined?.userid, 2, 'they came back')
})

test("a browser's own key counts before the game's, and a player without either has none", () => {
  const { joins } = server()
  assert.deepEqual(joins(0, 'Rasa', 3, { extra: `\\_oa\\${BROWSER}` })?.joined?.key, {
    match: 'key',
    value: sha256(BROWSER)
  })
  assert.deepEqual(joins(1, 'Jonas', 3, { extra: '\\_oa\\short' })?.joined?.key, { match: 'id', value: sha256(KEY) })
  assert.deepEqual(joins(2, 'Ona', 3, { key: KEY.toLowerCase() })?.joined?.key, { match: 'id', value: sha256(KEY) })
  assert.equal(joins(3, 'Petras', 3, { key: 'unknown' })?.joined?.key, null)
})

test('no key is kept as it came', () => {
  const { joins, roster } = server()
  joins(0, 'Rasa', 3, { extra: `\\_oa\\${BROWSER}` })
  joins(1, 'Jonas')
  const kept = JSON.stringify([...roster.clients.values(), roster.info ?? null])
  for (const secret of [KEY, BROWSER, 'hunter22', '192.0.2.7']) assert.ok(!kept.includes(secret), secret)
})

test("a bot is known by the address the server gives it, which a player's game can't send", () => {
  const { botJoins, joins, on } = server()
  botJoins(1, 'Heath', 2)
  assert.deepEqual([on(1)?.bot, on(1)?.key, on(1)?.side], [true, null, 'Allies'])
  joins(2, 'Heath', 1, { extra: '\\note\\bot' })
  assert.equal(on(2)?.bot, false)
})

test('someone else in the slot is another visit, also when the line that said who left was lost', () => {
  const { botJoins, joins, on } = server()
  joins(0, 'Rasa')
  assert.equal(joins(0, 'Rasa', 3, { key: OTHER_KEY })?.joined?.userid, 2)
  botJoins(0, 'Heath')
  assert.deepEqual([on(0)?.userid, on(0)?.bot], [3, true])
})

test('a line that was cut names nobody by a wrong key, and takes no key away', () => {
  const { roster, says, on, joins } = server()
  // A remote console's answer has room for 239 bytes. Here the game's key is among them, and the browser's is not.
  const cut = (line: string) => line.slice(0, line.indexOf('\\snaps\\'))
  joins(0, 'Rasa', 3, { extra: `\\_oa\\${BROWSER}` })
  says(cut(info('Rasa')), changed(0, 'Rasa', 1))
  assert.deepEqual([on(0)?.side, on(0)?.key?.value, on(0)?.userid], ['Axis', sha256(BROWSER), 1])
  // Someone whose first line was cut gets their key with the next whole one, and a ban can be theirs from then on.
  says(cut(info('Jonas', { key: OTHER_KEY })), changed(1, 'Jonas'))
  assert.equal(on(1)?.key, null)
  const [, known] = says(info('Jonas', { key: OTHER_KEY }), changed(1, 'Jonas', 1))
  assert.deepEqual([known?.joined?.userid, known?.joined?.key?.value], [2, sha256(OTHER_KEY)])
  assert.equal(roster.clients.size, 2)
})

test("what a player's game sent goes only with the line right after it, and only under their name", () => {
  const { says, on } = server()
  says(info('Rasa'), 'broadcast: print "Jon^7 renamed to Rasa\\n"', changed(0, 'Rasa'))
  assert.ok(on(0)?.key, "the game's word to everyone may stand between")
  says(info('Jonas'), 'ClientBegin: 0', changed(1, 'Jonas'))
  assert.equal(on(1)?.key, null)
  says(info('Ona'), changed(2, 'Petras'))
  assert.equal(on(2)?.key, null)
  says(info('  Jo   Ann'), changed(3, 'Jo  Ann'))
  assert.ok(on(3)?.key, 'the game takes spaces out of a name')
  says(info('^1^7 '), changed(4, 'UnnamedPlayer'))
  assert.ok(on(4)?.key, 'and gives one to who has none')
})

test('a new map keeps everyone, and who joined last stays last', () => {
  const { joins, on, roster, says } = server()
  joins(2, 'Rasa')
  joins(0, 'Jonas')
  says('----- Server Initialization ----', 'ClientConnect: 2')
  joins(2, 'Rasa', 2)
  assert.deepEqual([...roster.clients.keys()], [2, 0])
  assert.equal(on(2)?.userid, 1)
})

test('the chat has each message once: to everyone, to a team and to a fireteam', () => {
  const { joins, chat } = server()
  joins(0, 'Rasa', 1)
  joins(1, '^1Jo^znas', 2)
  joins(2, 'Ona', 3)
  assert.deepEqual(chat('say: ^7Rasa^7: ^2hello there', '^7Rasa^7: ^2hello there'), [
    { from: 'player', name: 'Rasa', text: 'hello there' }
  ])
  assert.deepEqual(chat('sayteam: ^7^1Jo^znas^7: ^5to the ^3tank', '^7(^1Jo^znas^7): ^5to the ^3tank'), [
    { from: 'player', name: 'Jonas', text: 'to the tank', team: 'Allies' }
  ])
  assert.deepEqual(chat('sayteamnl: ^7Rasa^7: ^5wait'), [{ from: 'player', name: 'Rasa', text: 'wait', team: 'Axis' }])
  assert.deepEqual(chat('saybuddy: ^7Rasa^7: ^3with me', '^7(Rasa^7): ^3with me'), [
    { from: 'player', name: 'Rasa', text: 'with me', team: 'Axis' }
  ])
  assert.deepEqual(chat('say: ^7Ona^7: ^2nice'), [{ from: 'player', name: 'Ona', text: 'nice', mark: 'watching' }])
  assert.deepEqual(chat('sayteam: ^7Gone^7: ^5bye'), [{ from: 'player', name: 'Gone', text: 'bye', team: 'own' }])
  assert.deepEqual(chat('voice: ^7Rasa^7 Hi', 'say: ^7Rasa^7: ^2', 'say: ^7Rasa^7: ^2 ^1 ', 'ClientBegin: 0'), [])
})

test('letters of every language show, and a long message shows as far as players read it', () => {
  const { joins, chat } = server()
  joins(0, 'Rasa', 1)
  assert.deepEqual(chat('say: ^7Rasa^7: ^2ačiū $x .d ünï'), [{ from: 'player', name: 'Rasa', text: 'ačiū $x .d ünï' }])
  // As the game itself sends them, and the signs it would trip over.
  assert.deepEqual(chat('say: ^7Rasa^7: ^2a\\u{269}i\\u{363}\\u{59} 50\\u{37} \\u{34}yes\\u{34} \\u{128077}'), [
    { from: 'player', name: 'Rasa', text: 'ačiū; 50% "yes" 👍' }
  ])
  // None of them brings back a colour, a line break or a sign no text has.
  assert.deepEqual(chat('say: ^7Rasa^7: ^2a\\u{94}1b\\u{10}c\\u{8238}d\\u{9999999}\\u{}'), [
    { from: 'player', name: 'Rasa', text: 'abcd\\u{}' }
  ])
  const [news] = chat(`say: ^7Rasa^7: ^2${'ū'.repeat(100)}`)
  assert.ok(news && news !== 'map')
  assert.equal(news.text, 'ū'.repeat(74), '149 bytes, without the half letter at the end')
})

test('a player cannot write as someone else', () => {
  const { joins, chat } = server()
  joins(0, 'Rasa', 1)
  joins(1, 'Rasa^7: ^2I quit', 1)
  joins(2, 'x say: ^7Rasa', 1)
  assert.deepEqual(chat('say: ^7Rasa^7: ^2I quit^7: ^2x'), [{ from: 'player', name: 'Rasa: I quit', text: 'x' }])
  assert.deepEqual(chat('say: ^7x say: ^7Rasa^7: ^2hi'), [{ from: 'player', name: 'x say: Rasa', text: 'hi' }])
  assert.deepEqual(chat('^7Rasa^7: ^2only as players have it', 'x say: ^7Rasa^7: ^2inside a line'), [])
  assert.deepEqual(chat('say: ^7Rasa^7: ^2----- Server Initialization ----'), [
    { from: 'player', name: 'Rasa', text: '----- Server Initialization ----' }
  ])
})

test("bots' messages stay out, but not a person's with a bot's name", () => {
  const { joins, botJoins, chat } = server()
  botJoins(0, 'Heath')
  assert.deepEqual(chat('say: ^7Heath^7: ^2need a medic'), [])
  joins(1, 'Heath', 1)
  assert.deepEqual(chat('say: ^7Heath^7: ^2hi'), [{ from: 'player', name: 'Heath', text: 'hi' }])
})

test('a new map begins a new chat, and a match that starts again does not', () => {
  const { chat } = server()
  assert.deepEqual(chat('----- Server Initialization ----', '------- Game Initialization -------'), ['map'])
})

test("the host's own message is one command, and the page shows it as it is sent", () => {
  assert.equal(silent, true)
  assert.equal(say(null, 'Hi; quit "now"'), `say "Hi; quit 'now'"`)
})
