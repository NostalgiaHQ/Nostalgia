// The admins' desk that the id Tech 3 games share (src/games/idtech3), for a game with teams and words of its own. What
// the desk does for each command is in quake3-admins.test.ts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { type Entry, isFor, sha256, withBan } from '../src/games/admin-entries.ts'
import { ADMINS, deskFile } from '../src/games/idtech3/desk-file.ts'
import { type DeskGame, openDesk } from '../src/games/idtech3/desk.ts'
import { departures } from '../src/games/idtech3/departures.ts'
import { bannedAs, playerKey } from '../src/games/idtech3/player-key.ts'

type Mode = 'siege' | 'race'

const GAME: DeskGame<Mode> = {
  name: 'Castle',
  teams: mode =>
    mode === 'siege'
      ? [
          { id: 'T', name: 'Attackers', command: 'outside' },
          { id: 'SPEC', name: 'Watchers', command: 'tower' }
        ]
      : [{ id: 'SPEC', name: 'Watchers', command: 'tower' }],
  newMatch: 'raise_gate'
}

const OWNER: Entry = {
  type: 'admin',
  id: 1,
  role: 'owner',
  match: 'key',
  value: sha256('o'.repeat(22)),
  secret: '',
  until: 0,
  name: 'Boss',
  by: 'Nostalgia Server'
}

/** A desk for that game with its owner in slot 0 and a player in slot 1, and what the server was told since. */
function setUp(mode: Mode, more: Partial<DeskGame<Mode>> = {}) {
  const sent: string[] = []
  const desk = openDesk(
    'f00d',
    { ...GAME, ...more },
    {
      read: () => [OWNER],
      write: () => {},
      running: () => true,
      send: line => void sent.push(line),
      log: () => {},
      mode: () => mode,
      map: () => 'keep',
      maps: () => ['keep'],
      changeMap: () => {},
      bots: () => {},
      changed: () => {},
      later: run => run()
    }
  )
  desk.heard(`f00d player 0 0 "${'o'.repeat(22)}" "" "Boss"`)
  desk.heard('f00d player 1 0 "" "" "Bob"')
  const said = (text: string) => {
    sent.length = 0
    desk.heard(`f00d said 0 ${text}`)
    return [...sent]
  }
  return { desk, said, sent }
}

test("a player is moved to one of the game's own teams, by its console's word for it", () => {
  const { desk, said, sent } = setUp('siege')
  assert.deepEqual(said('oa_team 2 T'), ['forceteam 1 outside', 'say "Boss moved Bob to the attackers."'])
  assert.deepEqual(said('oa_team 2 CT'), ['oa_tell 0 "This mode doesn\'t have that team."'])
  sent.length = 0
  desk.act({ kind: 'team', userid: 2, team: 'SPEC' })
  assert.deepEqual(sent, ['forceteam 1 tower', 'say "The host moved Bob to the watchers."'])

  const race = setUp('race')
  assert.deepEqual(
    race.said('oa_team 2 T'),
    ['oa_tell 0 "This mode doesn\'t have that team."'],
    'each mode has its own'
  )
  assert.throws(() => race.desk.act({ kind: 'team', userid: 2, team: 'T' }))
})

test('a game whose console moves players and starts votes in its own way has its own lines', () => {
  const { said } = setUp('siege', {
    moveLine: (slot, team) => `march ${team} ${slot}`,
    voteLine: (slot, map) => `ask ${map} ${slot}`,
    newsLine: text => `cry ${text}`
  })
  assert.deepEqual(said('oa_team 2 T'), ['march outside 1', 'cry "Boss moved Bob to the attackers."'])
  assert.deepEqual(said('oa_vote keep'), ['ask keep 0'])
  assert.deepEqual(setUp('siege').said('oa_vote keep'), ['oa_vote 0 keep'])
})

test('a slot tells who is in it, with their role, until they leave', () => {
  const { desk } = setUp('siege')
  assert.deepEqual(desk.at(0), { userid: 1, bot: false, role: 'owner' })
  assert.equal(desk.at(1)?.role, undefined)
  assert.equal(desk.at(1)?.userid, 2)
  desk.heard('f00d leave 1')
  assert.equal(desk.at(1), undefined)
})

test('a ban sends away everyone who plays with the same key', () => {
  const { desk, sent } = setUp('siege')
  const key = 'b'.repeat(22)
  for (const [slot, name] of [
    [2, 'Ann'],
    [3, 'Ann again'],
    [4, 'Cat']
  ] as const) {
    desk.heard(`f00d player ${slot} 0 "${name === 'Cat' ? 'c'.repeat(22) : key}" "" "${name}"`)
    desk.heard(`f00d begin ${slot}`)
  }
  sent.length = 0
  desk.act({ kind: 'ban', userid: 3, minutes: 0 })
  assert.deepEqual(
    sent.filter(line => line.startsWith('oa_drop')).map(line => line.split(' ')[1]),
    ['2', '3']
  )
})

test("a new match starts by the game's own line, and what it has no way for is refused in its name", () => {
  const { desk, said } = setUp('siege')
  assert.deepEqual(said('oa_newgame'), ['raise_gate', 'say "Boss restarted the match."'])
  assert.throws(
    () => desk.act({ kind: 'password', name: 'Bob', password: 'hunter2', role: 'admin' }),
    /^Error: Castle has no admin passwords\. Make an invite code instead\.$/
  )
})

test("the desk's file is in the engine folder, for its user only, and is written whole", () => {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-desk-')), 'engine-v1')
  const { read, write } = deskFile(root)
  assert.deepEqual(read(), [], 'a new server has no admins')
  write([OWNER])
  assert.deepEqual(read(), [OWNER])
  assert.deepEqual(fs.readdirSync(root), [ADMINS])
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(root, ADMINS)).mode & 0o777, 0o600)
  write([])
  assert.deepEqual(read(), [])
})

test("a player is known by their browser's key, or by their game's, and a ban goes by the name only without either", () => {
  const [browser, game] = ['made-up_browser_key-22', '0123456789abcdef0123456789ABCDEF']
  assert.deepEqual(playerKey(browser, game), { match: 'key', value: sha256(browser) })
  assert.deepEqual(playerKey('short', game), { match: 'id', value: sha256(game.toUpperCase()) })
  assert.equal(playerKey('', 'unknown'), null)
  assert.deepEqual(bannedAs(playerKey(browser, ''), 'Bob'), { match: 'key', value: sha256(browser) })
  assert.deepEqual(bannedAs(null, 'Bob'), { match: 'name', value: 'bob' })
})

test('a new ban takes the place of the one the same player had, under another id', () => {
  const now = Date.UTC(2026, 11, 31, 12)
  const known = bannedAs(null, 'Bob')
  const first = withBan([OWNER], known, { name: 'Bob', by: 'Boss', minutes: 0 }, now)
  assert.deepEqual(first, [
    OWNER,
    { type: 'ban', id: 2, role: '', ...known, secret: '', until: 0, name: 'Bob', by: 'Boss' }
  ])
  const second = withBan(first, known, { name: 'BOB', by: 'the host', minutes: 30 }, now)
  assert.deepEqual(
    second.map(({ id, until, name }) => [id, until, name]),
    [
      [1, 0, 'Boss'],
      [3, now / 1000 + 1800, 'BOB']
    ],
    'a page that still shows the old one cannot lift the new one'
  )
  // A role is not a ban, also for someone known the same way.
  assert.equal(withBan([OWNER], OWNER, { name: 'Boss', by: 'the host', minutes: 0 }).length, 2)
  assert.ok(isFor(second[1]!, known))
})

test('someone goes once their game listens, or at once when told to again, and a bot has no game to wait for', () => {
  const on = [
    { userid: 1, bot: false },
    { userid: 2, bot: false },
    { userid: 3, bot: true }
  ]
  const [slow, gone, bot] = on as [(typeof on)[0], (typeof on)[0], (typeof on)[0]]
  const waiting: (() => void)[] = []
  const sent: string[] = []
  const { start, began, drop, isLeaving } = departures<(typeof on)[0]>({
    find: userid => on.find(player => player.userid === userid),
    send: ({ userid }, why) => void sent.push(`${userid} ${why}`),
    later: run => void waiting.push(run)
  })
  drop(bot, 'kicked')
  assert.deepEqual(sent.splice(0), ['3 kicked'])
  drop(slow, 'kicked')
  drop(gone, 'kicked')
  began(slow)
  began(gone)
  assert.deepEqual([sent, isLeaving(slow)], [[], true])
  on.splice(1, 1)
  for (const run of waiting.splice(0)) run()
  assert.deepEqual(sent.splice(0), ['1 kicked'], 'the other left by themselves')
  began(slow)
  assert.equal(waiting.length, 0, 'a new map is no reason to wait again')
  drop(slow, 'banned')
  assert.deepEqual(sent.splice(0), ['1 banned'])
  start()
  assert.equal(isLeaving(slow), false)
  drop(slow, 'kicked')
  drop(slow, 'banned')
  assert.deepEqual(sent, ['1 banned'])
})
