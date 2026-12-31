// A Wolfenstein: Enemy Territory server's settings: a new server's, and the check of those from disk or a page.
import { validateBots } from '../bots.ts'
import { commonSettings } from '../settings.ts'
import { startingBots } from './bots.ts'
import { ALL_MAPS, fitMaps, startingMaps } from './maps.ts'
import { etMode } from './modes.ts'
import { SWITCHES, WEAPONS } from './options.ts'
import { type EtRules, type EtSettings, type EtWeapon, PORT, SLOTS } from './settings.ts'

/** The longest time limit, in minutes, the longest warm-up, in seconds, and the most a weapon can be limited to. */
const MINUTES_MAX = 180
const WARMUP_MAX = 300
const WEAPON_MAX = 32

/**
 * The rules a new server has. Unlike the game's own, nobody hurts their own team, the teams stay even, the warm-up is 30
 * seconds instead of 60, and a team has two of each heavy weapon, so that the others fight. The time limit is the map's.
 */
export const startingRules = (): EtRules => ({
  minutes: 0,
  friendlyFire: false,
  evenTeams: true,
  votes: false,
  warmup: 30,
  weapons: { rockets: 2, mortars: 2, machineGuns: 2, flamethrowers: 2 }
})

function wholeNumber(value: unknown, min: number, max: number, message: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw Error(message)
  return value
}

/** Rules from disk or a page (untrusted), as a clean copy. Rules saved without one get what a new server has. */
export function validateRules(data: unknown): EtRules {
  const given = (data ?? {}) as Partial<Record<keyof EtRules, unknown>>
  const rules = startingRules()
  const minutes = given.minutes ?? rules.minutes
  rules.minutes = wholeNumber(minutes, 0, MINUTES_MAX, `Choose a time limit from 0 to ${MINUTES_MAX}.`)
  const warmup = given.warmup ?? rules.warmup
  rules.warmup = wholeNumber(warmup, 0, WARMUP_MAX, `Choose a warm-up from 0 to ${WARMUP_MAX} seconds.`)
  for (const { rule, label } of SWITCHES) {
    const value = given[rule] ?? rules[rule]
    if (typeof value !== 'boolean') throw Error(`Turn ${label.toLowerCase()} on or off.`)
    rules[rule] = value
  }
  const weapons = (given.weapons ?? {}) as Partial<Record<EtWeapon, unknown>>
  for (const { weapon, label } of WEAPONS) {
    const message = `Choose a limit from 0 to ${WEAPON_MAX} for ${label.toLowerCase()}, or none.`
    rules.weapons[weapon] = wholeNumber(weapons[weapon] ?? rules.weapons[weapon], -1, WEAPON_MAX, message)
  }
  return rules
}

/** A new server's settings, running `mode`. */
export const defaults = (mode = 'etobj'): EtSettings => ({
  game: 'et',
  name: 'My Enemy Territory Server',
  ...startingMaps(),
  slots: SLOTS,
  port: PORT,
  lan: false,
  listed: false,
  joinPassword: '',
  folder: '',
  rotate: false,
  mode: etMode(mode),
  rules: startingRules(),
  bots: startingBots()
})

/** Checks settings from disk or a page (untrusted) and returns a clean copy, with a map and rotation the game offers. */
export function validate(data: Record<string, unknown>): EtSettings {
  const common = commonSettings(data, ALL_MAPS)
  return fitMaps({
    game: 'et',
    ...common,
    mode: etMode(String(data.mode)),
    rules: validateRules(data.rules),
    bots: validateBots(data.bots === undefined ? startingBots() : data.bots, common.slots)
  })
}
