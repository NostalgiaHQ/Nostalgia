// Quake III Arena's bots (src/games/quake3/bots.ts): who joins and who leaves, from the game's own lines.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { BotSettings } from '../src/games/bots.ts'
import { ask, botLimit, fill, startingBots } from '../src/games/quake3/bots.ts'
import { heard } from '../src/games/idtech3/chat.ts'
import { defaults, validate } from '../src/games/quake3/config.ts'
import { startVariables } from '../src/games/quake3/launch.ts'
import type { Quake3Mode } from '../src/games/quake3/modes.ts'
import { begin, configure, online, type Quake3Run } from '../src/games/quake3/run.ts'

/** A running server that does what it is told: `poll` is its next answer, and says which lines that sent. */
function server(mode: Quake3Mode, bots: Partial<BotSettings> = {}, slots = 8) {
  const sent: string[] = []
  const settings = { ...defaults(mode), slots, bots: { ...startingBots(mode), enabled: true, ...bots } }
  const run: Quake3Run = { settings, notes: begin({ args: [] }), link: { send: line => void obey(line) } }
  const says = (line: string) => void heard(run, line)
  const free = () => Array.from({ length: slots }, (_, slot) => slot).find(slot => !run.notes.clients.has(slot)) ?? -1
  const joins = (name: string, side = 0, bot = false, slot = free()) => {
    says(`ClientUserinfoChanged: ${slot} n\\${name}\\t\\${side}\\model\\sarge${bot ? '\\skill\\3.00' : ''}`)
    return slot
  }
  const leaves = (slot: number) => says(`ClientDisconnect: ${slot}`)
  function obey(line: string): void {
    sent.push(line)
    const [command, what, , side] = line.split(' ')
    if (command === 'addbot') joins('Bot', side === 'red' ? 1 : side === 'blue' ? 2 : 0, true)
    if (command === 'clientkick') leaves(Number(what))
  }
  const poll = () => {
    sent.length = 0
    online(run, [])
    return [...sent]
  }
  const on = (side?: string) =>
    [...run.notes.clients.values()].filter(client => client.bot && (!side || client.side === side)).length
  return { run, says, joins, leaves, poll, on }
}

test('bots fill a server as people come and go: none on an empty one, and one leaves for each who joins', () => {
  const { joins, leaves, poll, on } = server('q3ffa', { fill: 5, skill: 4 })
  assert.deepEqual(poll(), [], 'no one is on')
  const moss = joins('Moss')
  assert.deepEqual(poll(), Array(4).fill('addbot random 5'), 'the settings count skill from 0, the game from 1')
  assert.deepEqual(poll(), [], 'they are here')
  joins('Bob')
  assert.deepEqual(poll(), ['clientkick 4'], 'whoever came last')
  leaves(moss)
  assert.deepEqual(poll(), ['addbot random 5'])
  leaves(5)
  assert.equal(poll().length, 4)
  assert.equal(on(), 0, 'the last person took them along')
})

test('they play on an empty server when the host says so, and always leave a place free', () => {
  const { joins, poll, on } = server('q3ffa', { fill: 8, playWhenEmpty: true })
  poll()
  assert.equal(on(), 7)
  joins('Moss')
  poll()
  assert.equal(on(), 6)
})

test('on teams they keep the sides even, and the one who leaves is of the side the person joined', () => {
  const { joins, poll, on } = server('q3tdm', { fill: 6, playWhenEmpty: true })
  assert.deepEqual(poll().slice(0, 2), ['addbot random 3 red', 'addbot random 3 blue'])
  assert.deepEqual([on('red'), on('blue')], [3, 3])
  joins('Moss', 2)
  poll()
  assert.deepEqual([on('red'), on('blue')], [3, 2])
  joins('Bob', 1)
  poll()
  assert.deepEqual([on('red'), on('blue')], [2, 2])
})

test('in Tournament two play at most, so no bot stands in line before a person', () => {
  assert.equal(botLimit('q3duel', 8), 2)
  assert.equal(botLimit('q3ffa', 8), 7)
  assert.equal(startingBots('q3duel').fill, 2)
  const { joins, poll, on } = server('q3duel', { fill: 6, playWhenEmpty: true })
  poll()
  assert.equal(on(), 2)
  joins('Moss', 3)
  poll()
  assert.equal(on(), 1, 'Moss plays the other')
  joins('Bob', 3)
  poll()
  assert.equal(on(), 0)
})

test('of those who leave, one who only waits goes first', () => {
  const { run, joins, on } = server('q3duel', { enabled: false })
  joins('Sarge', 3, true)
  joins('Visor', 0, true)
  joins('Moss')
  run.notes.asked = 2
  assert.deepEqual(fill(run), ['clientkick 0'])
  assert.equal(on(), 2, 'fill only says who')
})

test("an admin in the game moves what the bots fill to, until the host's next change of the bots", () => {
  const { run, joins, poll, on } = server('q3ffa', { enabled: false })
  joins('Boss')
  assert.deepEqual(poll(), [])
  const does = (what: Parameters<typeof ask>[1]) => {
    for (const line of ask(run, what)) run.link?.send(line)
    return on()
  }
  assert.equal(does('add'), 1)
  assert.equal(does('add'), 2)
  assert.deepEqual(poll(), [], 'they stay')
  joins('Bob')
  poll()
  assert.equal(on(), 1, 'people still take their places')
  assert.equal(does('remove'), 0)
  assert.equal(does('add'), 1)
  assert.equal(does('kick'), 0)
  for (let person = 3; person < 8; person++) joins(`Person ${person}`)
  assert.throws(() => ask(run, 'add'), /one place stays free/)

  configure(run, { ...run.settings, name: 'Other' }, false)
  assert.notEqual(run.notes.asked, undefined, 'a new name is no change of the bots')
  configure(run, { ...run.settings, bots: { ...run.settings.bots, skill: 1 } }, false)
  assert.equal(run.notes.asked, undefined)
})

test('a server that does not answer is not told to bring bots: it may be loading a map', () => {
  const { run, joins } = server('q3ffa', { fill: 4 })
  joins('Moss')
  const sent: string[] = []
  run.link = { send: line => void sent.push(line) }
  online(run, undefined)
  assert.deepEqual(sent, [])
})

test('the settings are checked and kept, servers saved before Quake had bots have them off, and bots do not chat', () => {
  const made = defaults('q3tdm')
  assert.deepEqual(made.bots, { enabled: false, fill: 6, skill: 2, playWhenEmpty: false })
  const { bots: _bots, ...older } = made
  assert.deepEqual(validate(older).bots, made.bots)
  assert.equal(validate({ ...made, slots: 4, bots: { ...made.bots, fill: 12 } }).bots.fill, 4)
  assert.throws(() => validate({ ...made, bots: { ...made.bots, skill: 5 } }), /Invalid bot skill/)
  assert.ok(startVariables(made, '/engine', 'demoq3').some(([name, value]) => name === 'bot_nochat' && value === '1'))
})
