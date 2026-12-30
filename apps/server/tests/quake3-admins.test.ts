// Quake III Arena's admins (src/games/quake3/admins.ts): what the game's lines and the page's actions do, with a server's
// console that only remembers what it was told.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readListLine, type ListDraft, roleIn } from '../../../packages/protocol/src/admins.ts'
import { type Entry, sha256 } from '../src/games/admin-entries.ts'
import { openDesk } from '../src/games/quake3/admins.ts'
import type { Quake3Mode } from '../src/games/quake3/modes.ts'

const SECRET = 'f00d'
const NOW = Date.UTC(2026, 11, 30, 12)
/** A browser's secret, as one letter 22 times. */
const browser = (letter: string) => letter.repeat(22)

function setUp({ mode = 'q3tdm' as Quake3Mode, saved = [] as Entry[] } = {}) {
  const at = {
    now: NOW,
    saved,
    running: true,
    sent: [] as string[],
    logged: [] as string[],
    maps: ['q3dm1', 'q3dm7', 'q3dm17'],
    changedTo: [] as string[],
    /** What was asked of the bots, and whether there is no place for another. */
    bots: [] as string[],
    full: false,
    /** Whether what the desk does in a while waits for the test. */
    wait: false,
    waiting: [] as (() => void)[]
  }
  const desk = openDesk(SECRET, {
    read: () => at.saved,
    write: entries => void (at.saved = [...entries]),
    running: () => at.running,
    send: line => void at.sent.push(line),
    log: line => void at.logged.push(line),
    mode: () => mode,
    map: () => 'q3dm7',
    maps: () => at.maps,
    changeMap: map => void at.changedTo.push(map),
    bots(what) {
      if (at.full) throw Error('The server is full.')
      at.bots.push(what)
    },
    changed: () => {},
    now: () => at.now,
    later: run => void (at.wait ? at.waiting.push(run) : run())
  })
  const says = (line: string) => assert.equal(desk.heard(`${SECRET} ${line}`), true)
  const join = (slot: number, name: string, letter = '', bot = false) => {
    says(`player ${slot} ${bot ? 1 : 0} "${letter && browser(letter)}" "" "${name}"`)
    says(`begin ${slot}`)
  }
  /** What the server was told since the last look. */
  const sent = () => at.sent.splice(0)
  const said = (slot: number, text: string) => {
    sent()
    says(`said ${slot} ${text}`)
    return sent()
  }
  const userid = (name: string) => desk.roster([{ name, score: 0, seconds: 0 }])[0]?.userid
  return { at, desk, says, join, said, sent, userid }
}

const admin = (id: number, role: Entry['role'], letter: string): Entry => ({
  type: 'admin',
  id,
  role,
  match: 'key',
  value: sha256(browser(letter)),
  secret: '',
  until: 0,
  name: letter,
  by: 'Nostalgia Server'
})
const team = [admin(1, 'owner', 'o'), admin(2, 'admin', 'a'), admin(3, 'moderator', 'm')]

test('only lines that start with the secret are for the desk, so a name or a chat line is never one', () => {
  const { desk, join, userid } = setUp()
  assert.equal(desk.heard('Moss: f00d player 1 0 "" "" "Moss"'), false)
  assert.equal(desk.heard('player 1 0 "" "" "Moss"'), false)
  join(1, 'Moss')
  assert.equal(userid('Moss'), 1)
})

test("a player's page hears their role when they come into the game, on each map; one without a role hears nothing", () => {
  const { join, sent, says } = setUp({ saved: team })
  join(0, 'Guest', 'g')
  assert.deepEqual(sent(), [])
  join(1, 'Moss', 'm')
  assert.deepEqual(sent(), ['oa_send 1 "[oa] role 1"'])
  says('begin 1')
  assert.deepEqual(sent(), ['oa_send 1 "[oa] role 1"'])
})

test("the bar's lists have the players by slot from 1, and the maps with when each was last played", () => {
  const { at, desk, join, said } = setUp({ saved: team })
  desk.on('q3dm1')
  at.now += 5 * 60_000
  join(0, 'Moss', 'm')
  join(3, 'Sarge', '', true)
  let draft: ListDraft | null = null
  let done: ListDraft | null = null
  for (const line of said(0, 'oa_list')) {
    const text = /^oa_send 0 "(.*)"$/.exec(line)?.[1] ?? ''
    assert.ok(line.length < 256, 'the server drops a longer line')
    const read = readListLine(draft, text)
    draft = read?.draft ?? null
    done = read?.done ?? done
  }
  assert.deepEqual(done, {
    role: 'moderator',
    bots: true,
    map: 'q3dm7',
    players: { 1: { userid: 1, role: 'moderator', bot: false }, 4: { userid: 2, role: 'none', bot: true } },
    maps: [
      { name: 'q3dm1', minutes: 5 },
      { name: 'q3dm7', minutes: 0 },
      { name: 'q3dm17', minutes: null }
    ]
  })
})

test('each command does what its role may, and says so to everyone', () => {
  const { at, join, said } = setUp({ saved: team })
  join(0, 'Mod', 'm')
  join(1, 'Boss', 'a')
  join(2, 'Bob', 'b')
  assert.deepEqual(said(0, 'oa_kick 3'), ['oa_drop 2 "was kicked by Mod"'])
  assert.deepEqual(said(0, 'oa_slay 3'), ['oa_slay 2', 'say "Mod slew Bob."'])
  assert.deepEqual(said(0, 'oa_team 3 red'), ['forceteam 2 red', 'say "Mod moved Bob to the red team."'])
  assert.deepEqual(said(0, 'oa_vote q3dm17'), ['oa_vote 0 q3dm17'])
  assert.deepEqual(said(1, 'oa_newgame'), ['map_restart 0', 'say "Boss restarted the match."'])
  assert.deepEqual(said(1, 'oa_map q3dm17'), ['say "Boss changed the map to q3dm17."'])
  assert.deepEqual(at.changedTo, ['q3dm17'])

  const refused = 'oa_tell 0 "Your role doesn\'t allow that."'
  for (const command of ['oa_map q3dm17', 'oa_newgame', 'oa_bots add', 'oa_grant 3 moderator', 'oa_revoke 3'])
    assert.deepEqual(said(0, command), [refused], command)
  assert.deepEqual(said(0, 'oa_kick 2'), ['oa_tell 0 "Admins don\'t act on each other."'])
  assert.deepEqual(said(1, 'oa_grant 3 owner'), ['oa_tell 1 "Your role doesn\'t allow that."'])
})

test('a player without a role gets nothing done, whatever they send', () => {
  const { at, join, said } = setUp({ saved: team })
  join(0, 'Bob', 'b')
  join(1, 'Al', 'c')
  for (const command of ['oa_list', 'oa_kick 2', 'oa_map q3dm1', 'oa_bots kick', 'oa_grant 1 admin'])
    assert.deepEqual(said(0, command), ['oa_tell 0 "You don\'t have a role on this server."'], command)
  assert.deepEqual(at.saved, team)
})

test('nothing a player sends reaches the console beside the command it is part of', () => {
  const { join, said } = setUp({ saved: team })
  join(0, 'Boss', 'a')
  join(1, 'Bob;quit', 'b')
  for (const command of ['oa_map q3dm1;quit', 'oa_vote q3dm1;quit', 'oa_team 2 red;quit', 'oa_kick 2;quit'])
    assert.deepEqual(
      said(0, command).filter(line => !line.startsWith('oa_tell 0 "')),
      [],
      command
    )
  assert.deepEqual(said(0, 'oa_slay 2'), ['oa_slay 1', 'say "Boss slew Bob;quit."'])
})

test('a ban keeps the player out by their key under any name, until it runs out', () => {
  const { at, desk, join, said, says, sent } = setUp({ saved: team })
  join(0, 'Mod', 'm')
  join(1, 'Bob', 'b')
  assert.deepEqual(said(0, 'oa_ban 2 0'), ['oa_tell 0 "Moderators ban for a day at most."'])
  assert.deepEqual(said(0, 'oa_ban 2 30'), ['oa_drop 1 "was banned by Mod for 30 minutes"'])
  says('leave 1')
  join(1, 'Not Bob', 'b')
  assert.deepEqual(sent(), ['oa_drop 1 "is banned, 30 min left"'])
  says('leave 1')
  join(1, 'Bob', 'c')
  assert.deepEqual(sent(), [], 'their name is anyone’s')
  assert.deepEqual(
    desk.view().bans.map(({ name, by }) => [name, by]),
    [['Bob', 'Mod']]
  )
  at.now += 31 * 60_000
  join(2, 'Bob', 'b')
  assert.deepEqual(sent(), [])
  assert.deepEqual(desk.view().bans, [])
})

test('a player who is still loading goes once they are in, when their page can hear why', () => {
  const { at, desk, says, join, sent } = setUp()
  join(0, 'Moss', 'x')
  desk.act({ kind: 'ban', userid: 1, minutes: 30 })
  says('leave 0')
  at.wait = true
  sent()
  says(`player 0 0 "${browser('x')}" "" "Moss"`)
  says(`player 0 0 "${browser('x')}" "" "Moss"`)
  assert.deepEqual(sent(), [])
  says('begin 0')
  assert.deepEqual(sent(), [])
  at.waiting.splice(0).forEach(run => run())
  assert.deepEqual(sent(), ['oa_drop 0 "is banned, 30 min left"'])
  // One who never gets in goes when the host asks again.
  says(`player 1 0 "${browser('y')}" "" "Fern"`)
  desk.act({ kind: 'kick', userid: 3 })
  assert.deepEqual(sent(), [])
  desk.act({ kind: 'kick', userid: 3 })
  assert.deepEqual(sent(), ['oa_drop 1 "was kicked by the host"'])
})

test('a game that gives no key is banned by its name', () => {
  const { desk, join, says, sent } = setUp()
  join(0, 'Bob')
  desk.act({ kind: 'ban', userid: 1, minutes: 0 })
  assert.deepEqual(sent(), ['oa_drop 0 "was banned by the host until the ban is lifted"'])
  says('leave 0')
  join(0, 'BOB')
  assert.deepEqual(sent(), ['oa_drop 0 "is banned"'])
  desk.act({ kind: 'remove', id: 1 })
  says('leave 0')
  sent()
  join(0, 'Bob')
  assert.deepEqual(sent(), [])
})

test('an invite code makes one player an admin, once, and only until it runs out', () => {
  const { at, desk, join, said } = setUp()
  join(0, 'Moss', 'x')
  join(1, 'Bob', 'b')
  const { code } = desk.act({ kind: 'invite', role: 'admin' })
  assert.ok(code)
  assert.deepEqual(said(1, 'admin WRONG1'), ['oa_tell 1 "That code isn\'t right, or it has run out."'])
  const lines = said(0, `admin ${code.toLowerCase()}`)
  assert.equal(roleIn(/"(.*)"/.exec(lines[0] ?? '')?.[1] ?? ''), 'admin')
  assert.deepEqual(lines.slice(1), [
    'oa_tell 0 "You are an admin now. Press ~ for the admin menu"',
    'say "Moss joined the admins as an admin."'
  ])
  assert.deepEqual(said(1, `admin ${code}`), ['oa_tell 1 "That code isn\'t right, or it has run out."'])
  assert.deepEqual(
    desk.view().admins.map(({ name, role }) => [name, role]),
    [['Moss', 'admin']]
  )
  assert.ok(!JSON.stringify(at.saved).includes(browser('x')), 'only the hash of their key is kept')

  const late = desk.act({ kind: 'invite', role: 'owner' })
  at.now += 11 * 60_000
  assert.deepEqual(said(1, `admin ${late.code}`), ['oa_tell 1 "That code isn\'t right, or it has run out."'])
})

test('codes are not for guessing: ten wrong ones, and the player has to join again', () => {
  const { desk, join, said } = setUp()
  join(0, 'Bob', 'b')
  const { code } = desk.act({ kind: 'invite', role: 'admin' })
  for (let i = 0; i < 10; i++) said(0, 'admin AAAAAA')
  assert.deepEqual(said(0, `admin ${code}`), ['oa_tell 0 "Too many wrong codes. Join again to try more."'])
})

test('a role given or taken reaches the player at once, and only the owner takes one', () => {
  const { join, said, userid } = setUp({ saved: team })
  join(0, 'Owner', 'o')
  join(1, 'Boss', 'a')
  join(2, 'Bob', 'b')
  assert.deepEqual(said(1, 'oa_grant 3 moderator'), [
    'oa_send 2 "[oa] role 1"',
    'oa_tell 2 "You are a moderator now. Press ~ for the admin menu"',
    'say "Boss made Bob a moderator."'
  ])
  assert.deepEqual(said(1, 'oa_revoke 3'), ['oa_tell 1 "Your role doesn\'t allow that."'])
  assert.deepEqual(said(0, `oa_revoke ${userid('Bob')}`), [
    'oa_send 2 "[oa] role 0"',
    'oa_tell 2 "You no longer have a role on this server"',
    'say "Owner took Bob\'s role away."'
  ])
})

test('admins bring bots and send them away, one at a time or all; moderators do not', () => {
  const { at, join, said } = setUp({ saved: team })
  join(0, 'Boss', 'a')
  join(1, 'Sarge', '', true)
  for (const what of ['add', 'remove', 'kick', 'dance']) assert.deepEqual(said(0, `oa_bots ${what}`), [])
  assert.deepEqual(at.bots, ['add', 'remove', 'kick'])
  assert.deepEqual(said(0, 'oa_ban 2 30'), ['oa_tell 0 "Bots can\'t be banned. Remove them instead."'])
  at.full = true
  assert.deepEqual(said(0, 'oa_bots add'), ['oa_tell 0 "The server is full."'])
  join(2, 'Moss', 'm')
  assert.deepEqual(said(2, 'oa_bots add'), ['oa_tell 2 "Your role doesn\'t allow that."'])
})

test('players are moved only where the mode has a place for them', () => {
  const all = setUp({ mode: 'q3ffa', saved: team })
  all.join(0, 'Boss', 'a')
  all.join(1, 'Bob', 'b')
  assert.deepEqual(all.said(0, 'oa_team 2 SPEC')[0], 'forceteam 1 spectator')
  assert.deepEqual(all.said(0, 'oa_team 2 FREE')[0], 'forceteam 1 free')
  assert.deepEqual(all.said(0, 'oa_team 2 red'), ['oa_tell 0 "This mode doesn\'t have that team."'])
  assert.throws(() => all.desk.act({ kind: 'team', userid: 2, team: 'red' }), /one of the game’s teams/)
})

test("the page's players get their user ID and role, also two with one name and names the game can't write", () => {
  const { desk, join } = setUp({ saved: team })
  join(1, 'Bob', 'b')
  join(2, 'Bob', 'm')
  join(4, '??o', 'c')
  const player = (name: string) => ({ name, score: 1, seconds: 9 })
  assert.deepEqual(desk.roster([player('Bob'), player('Bob'), player('Žio'), player('New')]).slice(0, 2), [
    { ...player('Bob'), userid: 1, bot: false },
    { ...player('Bob'), userid: 2, bot: false, role: 'moderator' }
  ])
  assert.equal(desk.roster([player('New')])[0]?.userid, undefined)
})

test('the host acts on anyone while the server runs, and changes the lists while it is stopped', () => {
  const { at, desk, join, sent } = setUp({ saved: team })
  join(0, 'Owner', 'o')
  sent()
  desk.act({ kind: 'kick', userid: 1 })
  assert.deepEqual(sent(), ['oa_drop 0 "was kicked by the host"'])
  at.running = false
  assert.throws(() => desk.act({ kind: 'kick', userid: 1 }), /Start the server/)
  assert.deepEqual(
    desk.act({ kind: 'remove', id: 1 }).admins.map(({ id }) => id),
    [2, 3]
  )
  assert.deepEqual(sent(), [])
  assert.throws(() => desk.act({ kind: 'password', name: 'Bob', password: 'hunter2', role: 'admin' }), /invite code/)
})

test('a server that starts again has nobody on it, and the numbers of those before are not used again', () => {
  const { desk, join, userid } = setUp()
  join(0, 'Bob', 'b')
  desk.start()
  assert.equal(userid('Bob'), undefined)
  join(0, 'Al', 'c')
  assert.equal(userid('Al'), 2)
})
