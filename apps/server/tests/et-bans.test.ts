// Whom the host of a Wolfenstein: Enemy Territory server moves, sends away and keeps out (src/games/et/bans.ts): the server's
// own lines on one side, the page's actions on the other, and a console that only remembers what it was told.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Entry } from '../src/games/admin-entries.ts'
import { openBans } from '../src/games/et/bans.ts'
import { begin, type EtRun, heard } from '../src/games/et/run.ts'
import { defaults } from '../src/games/et/config.ts'

const NOW = Date.UTC(2026, 11, 31, 12)

function setUp(saved: Entry[] = []) {
  const at = {
    now: NOW,
    saved,
    running: true,
    sent: [] as string[],
    logged: [] as string[],
    changed: 0,
    waiting: [] as (() => void)[]
  }
  const run: EtRun = {
    settings: defaults(),
    notes: begin({ args: [] }),
    link: { send: line => void at.sent.push(line) }
  }
  const bans = openBans({
    read: () => at.saved,
    write: entries => void (at.saved = [...entries]),
    running: () => at.running,
    send: line => void at.sent.push(line),
    log: line => void at.logged.push(line),
    clients: () => run.notes.clients,
    changed: () => void at.changed++,
    now: () => at.now,
    later: done => void at.waiting.push(done)
  })
  run.notes = begin({ args: [], bans })
  /** Someone connects. Their game loads the map until `plays`. A `key` of null is a game that gives none. */
  const connects = (slot: number, name: string, key: string | null = `${slot}`, bot = false) => {
    const guid = key === null ? 'unknown' : key.padStart(32, 'A')
    heard(run, `Userinfo: \\name\\${name}${bot ? '\\ip\\bot' : `\\cl_guid\\${guid}\\ip\\192.0.2.7:27961`}`)
    heard(run, `ClientUserinfoChanged: ${slot} n\\${name}\\t\\3\\c\\0`)
    return run.notes.clients.get(slot)!.userid
  }
  const plays = (slot: number) => {
    heard(run, `ClientBegin: ${slot}`)
    for (const done of at.waiting.splice(0)) done()
  }
  const joins = (...who: Parameters<typeof connects>) => {
    const userid = connects(...who)
    plays(who[0])
    return userid
  }
  const leaves = (slot: number) => {
    heard(run, `ClientDisconnect: ${slot}`)
    told()
  }
  /** What the server was told since the last look. */
  const told = () => at.sent.splice(0)
  return { at, bans, connects, plays, joins, leaves, told }
}

test('a kick goes by the slot and never bans the address, which everyone in a browser shares', () => {
  const { at, bans, joins, told } = setUp()
  const userid = joins(3, '^1Ra^7sa')
  bans.act({ kind: 'kick', userid })
  assert.deepEqual(told(), ['clientkick 3 -1'])
  assert.deepEqual(at.logged, ['Rasa was kicked by the host.'])
  assert.equal(at.saved.length, 0)
  assert.throws(() => bans.act({ kind: 'kick', userid: 99 }), /That player has left/)
  at.running = false
  assert.throws(() => bans.act({ kind: 'kick', userid }), /Start the server to act on its players/)
})

test('someone whose game is still loading goes once they are in, or at once when asked again', () => {
  const { bans, connects, plays, told } = setUp()
  const [slow, stuck] = [connects(0, 'Slow'), connects(1, 'Stuck')]
  bans.act({ kind: 'kick', userid: slow })
  bans.act({ kind: 'kick', userid: stuck })
  assert.deepEqual(told(), [], 'they would hear nothing and wait for ever')
  plays(0)
  assert.deepEqual(told(), ['clientkick 0 -1'])
  bans.act({ kind: 'kick', userid: stuck })
  assert.deepEqual(told(), ['clientkick 1 -1'])
})

test('a ban keeps someone out by their key, under any name, until it runs out or is lifted', () => {
  const { at, bans, joins, leaves, told } = setUp()
  const list = bans.act({ kind: 'ban', userid: joins(2, 'Rasa', 'B'), minutes: 60 })
  assert.deepEqual(told(), ['clientkick 2 -1'])
  assert.deepEqual(list.bans, [{ id: 1, name: 'Rasa', until: NOW + 3_600_000, by: 'the host' }])
  assert.deepEqual([list.admins, list.invites], [[], []])
  assert.equal(at.saved[0]?.match, 'id')
  assert.ok(!JSON.stringify(at.saved).includes('AAAA'), 'the key itself is kept nowhere')
  assert.equal(at.changed, 1)
  assert.equal(bans.changedAt(), NOW)
  leaves(2)

  joins(4, 'Someone else', 'B')
  assert.deepEqual(told(), ['clientkick 4 -1'])
  assert.equal(at.logged.at(-1), 'Someone else is banned, 1 h left.')
  leaves(4)
  joins(4, 'Rasa', 'C')
  assert.deepEqual(told(), [], 'a name is not enough')
  leaves(4)

  at.now += 3_600_001
  joins(4, 'Rasa', 'B')
  assert.deepEqual(told(), [], 'it has run out')
  const forever = bans.act({ kind: 'ban', userid: joins(5, 'Kazys', 'D'), minutes: 0 })
  assert.equal(at.logged.at(-1), 'Kazys was banned by the host until the ban is lifted.')
  leaves(5)
  told()
  assert.deepEqual(bans.act({ kind: 'remove', id: forever.bans[0]!.id }).bans, [])
  joins(5, 'Kazys', 'D')
  assert.deepEqual(told(), [])
})

test('a ban sends away everyone who has that key, and someone without a key is known by name', () => {
  const { bans, joins, leaves, told } = setUp()
  const userid = joins(0, 'Rasa', 'B')
  joins(1, 'Rasa again', 'B')
  joins(2, 'Someone', null)
  bans.act({ kind: 'ban', userid, minutes: 30 })
  assert.deepEqual(told(), ['clientkick 0 -1', 'clientkick 1 -1'])
  const nameless = bans.act({ kind: 'ban', userid: joins(3, '^1Ann', null), minutes: 30 })
  assert.equal(nameless.bans[1]?.name, 'Ann')
  leaves(3)
  joins(3, 'ANN', null)
  assert.deepEqual(told(), ['clientkick 3 -1'])
})

test('bots are moved and never banned, and there are no admins to make', () => {
  const { bans, joins, told } = setUp()
  const userid = joins(1, 'Heath', null, true)
  assert.throws(() => bans.act({ kind: 'ban', userid, minutes: 0 }), /Bots can't be banned/)
  for (const action of [
    { kind: 'grant', userid, role: 'admin' },
    { kind: 'revoke', userid },
    { kind: 'invite', role: 'admin' },
    { kind: 'password', name: 'Rasa', password: 'long-word', role: 'admin' }
  ])
    assert.throws(() => bans.act(action), /Enemy Territory has no admins/, action.kind)
  assert.deepEqual(told(), [])
  bans.act({ kind: 'team', userid, team: 'Allies' })
  assert.deepEqual(told(), ['forceteam 1 allies', 'say "The host moved Heath to the Allies."'])
})

test('a move goes to the right player, also where someone is called like their slot', () => {
  const { bans, joins, told } = setUp()
  const userid = joins(3, 'Rasa')
  joins(4, '3')
  joins(5, '03')
  bans.act({ kind: 'team', userid, team: 'SPEC' })
  assert.deepEqual(told(), ['forceteam 003 spectator', 'say "The host moved Rasa to the spectators."'])
  assert.throws(() => bans.act({ kind: 'team', userid, team: 'CT' }), /Choose one of the game/)
})

test("a new start forgets who was on, and reads the last one's bans", () => {
  const first = setUp()
  first.bans.act({ kind: 'ban', userid: first.joins(0, 'Rasa', 'B'), minutes: 0 })
  const next = setUp(first.at.saved)
  next.connects(6, 'Rasa', 'B')
  assert.deepEqual(next.told(), [])
  next.plays(6)
  assert.deepEqual(next.told(), ['clientkick 6 -1'])
  assert.equal(next.at.logged.at(-1), 'Rasa is banned.')
})
