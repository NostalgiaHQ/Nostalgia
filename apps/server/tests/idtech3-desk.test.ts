// The admins' desk that the id Tech 3 games share (src/games/idtech3), for a game with teams and words of its own. What
// the desk does for each command is in quake3-admins.test.ts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { type Entry, sha256 } from '../src/games/admin-entries.ts'
import { ADMINS, deskFile } from '../src/games/idtech3/desk-file.ts'
import { type DeskGame, openDesk } from '../src/games/idtech3/desk.ts'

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
function setUp(mode: Mode) {
  const sent: string[] = []
  const desk = openDesk('f00d', GAME, {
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
  })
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
