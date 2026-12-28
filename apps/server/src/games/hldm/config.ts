// A Half-Life Deathmatch server's settings: a new server's, and the check of those from disk or a page.
import type { GameMode } from '../../shared/modes.ts'
import { defaultBots, validateBots } from '../goldsrc/bots.ts'
import { commonSettings } from '../settings.ts'
import { hldm } from './game.ts'
import { ALL_MAPS, startingMaps } from './maps.ts'
import { type HldmMode, hldmMode, isHldmMode } from './modes.ts'
import { type HldmLimit, LIMIT_LABELS, SWITCHES } from './options.ts'
import { validateAmxx } from './plugins.ts'
import type { HldmRules, HldmSettings } from './settings.ts'

/** The most each limit can be; each may be 0, for none. */
export const LIMIT_MAX: Readonly<Record<HldmLimit, number>> = { frags: 999, minutes: 180 }

/** The limits a new server of each mode has. */
const LIMITS: Readonly<Record<HldmMode, Pick<HldmRules, HldmLimit>>> = {
  hlffa: { frags: 30, minutes: 15 },
  hltdm: { frags: 75, minutes: 20 },
  hlinstagib: { frags: 50, minutes: 15 }
}

/** A new server's rules: the game's own, but with the flashlight and with falls that hurt by their height. */
export const defaultRules = (mode: HldmMode): HldmRules => ({
  ...LIMITS[mode],
  friendlyFire: false,
  fallDamage: true,
  weaponStay: false,
  flashlight: true,
  footsteps: true,
  forceRespawn: true
})

/** Rules from disk or a page (untrusted), as a clean copy. Rules saved without one get the mode's own. */
export function validateRules(data: unknown, mode: HldmMode): HldmRules {
  const given = (data ?? {}) as Partial<Record<keyof HldmRules, unknown>>
  const rules = defaultRules(mode)
  for (const limit of Object.keys(LIMIT_MAX) as HldmLimit[]) {
    const value = given[limit] ?? rules[limit]
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > LIMIT_MAX[limit])
      throw Error(`Choose a ${LIMIT_LABELS[limit].toLowerCase()} from 0 to ${LIMIT_MAX[limit]}.`)
    rules[limit] = value
  }
  for (const { rule, label } of SWITCHES) {
    const value = given[rule] ?? rules[rule]
    if (typeof value !== 'boolean') throw Error(`Turn ${label.toLowerCase()} on or off.`)
    rules[rule] = value
  }
  return rules
}

/** A new server's settings, running `mode`. */
export function defaults(mode: GameMode = 'hlffa'): HldmSettings {
  const own = hldmMode(mode)
  return {
    game: hldm.id,
    name: 'My Half-Life Server',
    ...startingMaps(),
    slots: hldm.slots,
    port: hldm.port,
    lan: false,
    listed: false,
    folder: '',
    rotate: false,
    mode: own,
    rules: defaultRules(own),
    bots: defaultBots(),
    amxx: validateAmxx(),
    localAdmin: true
  }
}

/** Checks settings from disk or a page (untrusted) and returns a clean copy. */
export function validate(data: Record<string, unknown>): HldmSettings {
  const common = commonSettings(data, ALL_MAPS)
  if (!isHldmMode(data.mode)) throw Error("Choose one of Half-Life Deathmatch's modes.")
  // Off unless saved on, as Counter-Strike's: an update must not make admins of players on this computer.
  const localAdmin = data.localAdmin ?? false
  if (typeof localAdmin !== 'boolean') throw Error('Invalid admin setting.')
  return {
    game: hldm.id,
    ...common,
    mode: data.mode,
    rules: validateRules(data.rules, data.mode),
    bots: validateBots(data.bots, common.slots),
    amxx: validateAmxx(data.amxx),
    localAdmin
  }
}
