// The admins of a Wolfenstein: Enemy Territory server: the lines its game code prints for the desk (admins/relay.c in our
// fork of ET: Legacy) on one side, and a console that only remembers what it was told on the other. What the desk does
// for each command is in quake3-admins.test.ts.
import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import type { ControlHost } from '../src/games/driver.ts'
import { type Entry, sha256 } from '../src/games/admin-entries.ts'
import { ask, botVariables } from '../src/games/et/bots.ts'
import { defaults } from '../src/games/et/config.ts'
import { control } from '../src/games/et/control.ts'
import { deskFile } from '../src/games/idtech3/desk-file.ts'
import { begin, configure, type EtRun, heard, online } from '../src/games/et/run.ts'
import { serverConfig } from '../src/games/et/server-config.ts'
import type { EtLaunch } from '../src/games/et/launch.ts'
import type { EtSettings } from '../src/games/et/settings.ts'
import type { Player } from '../src/shared/types.ts'
import { engineFolder, gameFolder } from './et-folders.ts'

const BROWSER = 'made-up_browser_key-22'
const OWNER: Entry = {
  type: 'admin',
  id: 1,
  role: 'owner',
  match: 'key',
  value: sha256(BROWSER),
  secret: '',
  until: 0,
  name: 'Rasa',
  by: 'the host'
}

/** A server that runs, with an owner in slot 0, Jonas in slot 3 and a bot in slot 4, as the game tells of them. */
function setUp(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const [root, folder] = [engineFolder(), gameFolder()]
  deskFile(root).write([OWNER])
  const sent: string[] = []
  const settings: EtSettings = { ...defaults(), folder }
  const server: { run: EtRun | null; log(): void; changeMap(map: string): void } = {
    run: null,
    log: () => {},
    changeMap: map => void sent.push(`map ${map}`)
  }
  const host = { root, server, settings: () => settings, changed: () => {} } as unknown as ControlHost<EtSettings>
  const made = control(host)
  const launch = made.plan(settings) as EtLaunch
  const run: EtRun = { settings, notes: begin(launch), map: 'oasis', link: { send: line => void sent.push(line) } }
  server.run = run
  const secret = launch.desk!.secret
  const relay = (line: string) => heard(run, `${secret} ${line}`)
  const joins = (slot: number, name: string, browser = '', bot = false) => {
    heard(run, `Userinfo: \\name\\${name}\\ip\\${bot ? 'bot' : '192.0.2.7:27961'}`)
    heard(run, `ClientUserinfoChanged: ${slot} n\\${name}\\t\\${slot % 2 ? 1 : 2}\\c\\0`)
    relay(`player ${slot} ${bot ? 1 : 0} "${browser}" "" "${name}"`)
    relay(`begin ${slot}`)
    t.mock.timers.tick(1000)
  }
  joins(0, 'Rasa', BROWSER)
  joins(3, 'Jonas')
  joins(4, 'Heath', '', true)
  /** What the server is told after a player's command, as their page sends it. */
  const says = (slot: number, text: string) => {
    sent.length = 0
    assert.equal(relay(`said ${slot} ${text}`), true, 'nobody else reads it')
    return [...sent]
  }
  const act = (input: object) => {
    sent.length = 0
    made.handlers!.adminAction!(input)
    return [...sent]
  }
  return { made, run, settings, launch, root, sent, says, act, joins }
}

test('the secret of the desk is in the file the server reads, and not on its command line', t => {
  const { launch, settings } = setUp(t)
  assert.ok(launch.desk!.secret.length >= 32)
  assert.ok(!launch.args.some(arg => arg.includes(launch.desk!.secret)))
  assert.match(serverConfig(settings, { rconPassword: 'x', relay: 'f00d' }), /^set nostalgia_relay "f00d"$/m)
  assert.doesNotMatch(serverConfig(settings, { rconPassword: 'x' }), /nostalgia_relay/)
})

test("an admin moves, slays and sends away by the game code's own commands, which go by the slot", t => {
  const { says } = setUp(t)
  assert.deepEqual(says(0, 'oa_team 2 Axis'), ['oa_team 3 axis', 'oa_news "Rasa moved Jonas to the Axis."'])
  assert.deepEqual(says(0, 'oa_team 2 SPEC'), ['oa_team 3 spectator', 'oa_news "Rasa moved Jonas to the spectators."'])
  assert.deepEqual(says(0, 'oa_slay 2'), ['oa_slay 3', 'oa_news "Rasa slew Jonas."'])
  assert.deepEqual(says(0, 'oa_kick 2'), ['oa_drop 3 "was kicked by Rasa"'])
  assert.deepEqual(says(3, 'oa_kick 1'), ['oa_tell 3 "You don\'t have a role on this server."'])
})

test('a vote on a map, a new map and a new match', t => {
  const { says } = setUp(t)
  assert.deepEqual(says(0, 'oa_vote radar'), ['oa_vote map radar 0'])
  assert.deepEqual(says(0, 'oa_map radar'), ['map radar', 'oa_news "Rasa changed the map to radar."'])
  assert.deepEqual(says(0, 'oa_map dust2'), ['oa_tell 0 "This server doesn\'t offer that map."'])
  assert.deepEqual(says(0, 'oa_newgame'), ['reset_match', 'oa_news "Rasa restarted the match."'])
})

test('the host makes a code, and who types it has the role from then on', t => {
  const { made, says } = setUp(t)
  const { code } = made.handlers!.adminAction!({ kind: 'invite', role: 'moderator' }) as { code: string }
  assert.deepEqual(says(3, 'admin wrong'), ['oa_tell 3 "Your game gives no key to know you again by."'])
  assert.ok(says(0, `admin ${code}`).join().includes('already'), 'an owner stays one')
})

test('the host acts by the same way, and a kicked player hears who did it', t => {
  const { act } = setUp(t)
  assert.deepEqual(act({ kind: 'kick', userid: 2 }), ['oa_drop 3 "was kicked by the host"'])
  assert.deepEqual(act({ kind: 'team', userid: 2, team: 'Allies' }), [
    'oa_team 3 allies',
    'oa_news "The host moved Jonas to the Allies."'
  ])
})

test('the players on the page have their roles by their slots, also where two share a name', t => {
  const { run, joins } = setUp(t)
  joins(5, 'Rasa')
  const seen = (name: string, bot = false): Player => ({ name, score: 0, seconds: 0, bot })
  const { roster } = online(run, [seen('Rasa'), seen('Jonas', true), seen('Heath', true), seen('Rasa')], 1000)
  assert.deepEqual(
    roster?.map(({ userid, bot, role }) => [userid, bot, role]),
    [
      [1, false, 'owner'],
      [2, false, undefined],
      [3, true, undefined],
      [4, false, undefined]
    ]
  )
})

test('an admin has one bot more, one less or none, until the host changes the bots', t => {
  const { run, says, settings } = setUp(t)
  const count = (lines: readonly string[]) => lines.find(line => line.startsWith('set bots_count'))
  // Two people and a bot are on.
  assert.equal(count(says(0, 'oa_bots add')), 'set bots_count 2')
  assert.equal(count(says(0, 'oa_bots remove')), 'set bots_count 0')
  assert.equal(count(says(0, 'oa_bots add')), 'set bots_count 2')
  assert.equal(count(says(0, 'oa_bots kick')), 'set bots_count 0')
  assert.equal(run.notes.asked, 0)
  configure(run, { ...settings, bots: { ...settings.bots, fill: 5 } }, false)
  assert.equal(run.notes.asked, undefined)
  const small = { ...run, settings: { ...settings, slots: 4 } }
  assert.throws(() => ask(small, 'add'), /The server is full/)
  assert.deepEqual(botVariables({ bots: { ...settings.bots, enabled: false }, slots: 16 }, 1).at(-1), [
    'bots_count',
    '0'
  ])
})
