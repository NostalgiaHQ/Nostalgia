// A Day of Defeat server's settings: a new server's, and the check of those from disk or a page.
import type { GameMode } from '../../shared/modes.ts'
import { defaultBots, validateBots } from '../bots.ts'
import { commonSettings } from '../settings.ts'
import { dod } from './game.ts'
import { ALL_MAPS, fitMaps, startingMaps } from './maps.ts'
import { dodMode, isDodMode } from './modes.ts'
import { ROLES, SWITCHES } from './options.ts'
import { validateAmxx } from './plugins.ts'
import type { DodRole, DodRules, DodSettings } from './settings.ts'

/** The longest time limit, in minutes, and the most players a class can be limited to. */
const MINUTES_MAX = 180
const CLASS_MAX = 32

/** A new server's rules: the game's own, but with few enough snipers, machine guns and rockets that others fight. */
export const defaultRules = (): DodRules => ({
  minutes: 20,
  friendlyFire: false,
  kickTeamKillers: true,
  evenTeams: true,
  teamCamera: true,
  footsteps: true,
  classes: { assault: -1, support: -1, snipers: 2, machineGunners: 2, rockets: 2 }
})

function wholeNumber(value: unknown, min: number, max: number, message: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw Error(message)
  return value
}

/** Rules from disk or a page (untrusted), as a clean copy. Rules saved without one get a new server's. */
export function validateRules(data: unknown): DodRules {
  const given = (data ?? {}) as Partial<Record<keyof DodRules, unknown>>
  const rules = defaultRules()
  const minutes = given.minutes ?? rules.minutes
  rules.minutes = wholeNumber(minutes, 0, MINUTES_MAX, `Choose a time limit from 0 to ${MINUTES_MAX}.`)
  for (const { rule, label } of SWITCHES) {
    const value = given[rule] ?? rules[rule]
    if (typeof value !== 'boolean') throw Error(`Turn ${label.toLowerCase()} on or off.`)
    rules[rule] = value
  }
  const classes = (given.classes ?? {}) as Partial<Record<DodRole, unknown>>
  for (const { role, label } of ROLES) {
    const message = `Choose a limit from 0 to ${CLASS_MAX} for ${label.toLowerCase()}, or none.`
    rules.classes[role] = wholeNumber(classes[role] ?? rules.classes[role], -1, CLASS_MAX, message)
  }
  return rules
}

/** A new server's settings, running `mode`. */
export const defaults = (mode: GameMode = 'dodobj'): DodSettings => ({
  game: dod.id,
  name: 'My Day of Defeat Server',
  ...startingMaps(),
  slots: dod.slots,
  port: dod.port,
  lan: false,
  listed: false,
  joinPassword: '',
  folder: '',
  rotate: false,
  mode: dodMode(mode),
  rules: defaultRules(),
  bots: defaultBots(),
  amxx: validateAmxx(),
  localAdmin: true
})

/** Checks settings from disk or a page (untrusted) and returns a clean copy, with a map and rotation the game offers. */
export function validate(data: Record<string, unknown>): DodSettings {
  const common = commonSettings(data, ALL_MAPS)
  if (!isDodMode(data.mode)) throw Error("Choose one of Day of Defeat's modes.")
  // Off unless saved on, as Counter-Strike's: an update must not make admins of players on this computer.
  const localAdmin = data.localAdmin ?? false
  if (typeof localAdmin !== 'boolean') throw Error('Invalid admin setting.')
  return fitMaps({
    game: dod.id,
    ...common,
    mode: data.mode,
    rules: validateRules(data.rules),
    bots: validateBots(data.bots, common.slots),
    amxx: validateAmxx(data.amxx),
    localAdmin
  })
}
