// Wolfenstein: Enemy Territory's bots (src/games/et/bots.ts): how many the game is told to have, as people come and go.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { BotSettings } from '../src/games/bots.ts'
import { type BotNotes, botVariables, fill, startingBots } from '../src/games/et/bots.ts'
import { defaults } from '../src/games/et/config.ts'
import { follow, newRoster } from '../src/games/et/lines.ts'

/** A running server: `poll` is its next answer, and says which lines that sent. */
function server(bots: Partial<BotSettings> = {}, slots = 16) {
  const notes: BotNotes = newRoster()
  const run = { settings: { ...defaults(), slots, bots: { ...startingBots(), enabled: true, ...bots } }, notes }
  const joins = (slot: number, name: string, ip = '192.0.2.7:50144') => {
    follow(notes, `Userinfo: \\name\\${name}\\rate\\25000\\snaps\\20\\ip\\${ip}`)
    follow(notes, `ClientUserinfoChanged: ${slot} n\\${name}\\t\\1\\c\\0\\lc\\0`)
  }
  return { run, joins, leaves: (slot: number) => follow(notes, `ClientDisconnect: ${slot}`), poll: () => fill(run) }
}

test('bots fill a server as people come and go: none on an empty one, and one less for each who joins', () => {
  const { joins, leaves, poll } = server({ fill: 6, skill: 4 })
  assert.deepEqual(poll(), ['set bots_skill 5', 'set bots_count 0'], 'the settings count skill from 0, the game from 1')
  assert.deepEqual(poll(), [], 'the game knows')
  joins(0, 'Rasa')
  assert.deepEqual(poll(), ['set bots_count 5'])
  for (let slot = 1; slot <= 5; slot++) joins(slot, `Bot ${slot}`, 'bot')
  assert.deepEqual(poll(), [], 'bots are no people')
  joins(6, 'Jonas')
  assert.deepEqual(poll(), ['set bots_count 4'])
  leaves(0)
  assert.deepEqual(poll(), ['set bots_count 5'])
  leaves(6)
  assert.deepEqual(poll(), ['set bots_count 0'], 'the last person took them along')
})

test('they play on an empty server when the host says so, and always leave a place free', () => {
  const { joins, poll } = server({ fill: 8, playWhenEmpty: true }, 8)
  assert.deepEqual(poll().at(-1), 'set bots_count 7')
  for (let slot = 0; slot < 8; slot++) joins(slot, `Player ${slot}`)
  assert.deepEqual(poll(), ['set bots_count 0'], 'never less than none')
})

test("the host's changes reach a running server, and only those", () => {
  const { run, joins, poll } = server({ fill: 4 })
  joins(0, 'Rasa')
  assert.deepEqual(poll(), ['set bots_skill 3', 'set bots_count 3'])
  run.settings.bots = { ...run.settings.bots, skill: 0 }
  assert.deepEqual(poll(), ['set bots_skill 1'])
  run.settings.bots = { ...run.settings.bots, enabled: false }
  assert.deepEqual(poll(), ['set bots_count 0'])
})

test('a new server has its bots off, and six on each side once they are on', () => {
  assert.deepEqual(startingBots(), { enabled: false, fill: 12, skill: 2, playWhenEmpty: false })
  const { slots } = defaults()
  assert.deepEqual(botVariables({ bots: { ...startingBots(), enabled: true }, slots }, 1), [
    ['bots_skill', '3'],
    ['bots_count', '11']
  ])
})
