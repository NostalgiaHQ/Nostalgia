// An OpenArena server's settings: a new server's, and the check of those from disk or a page.
import type { GameMode } from '../../shared/modes.ts'
import { validateBots } from '../bots.ts'
import { commonSettings } from '../settings.ts'
import { startingBots } from './bots.ts'
import { openarena } from './game.ts'
import { ALL_MAPS, fitMaps, startingMaps } from './maps.ts'
import { isOpenArenaMode, openArenaMode, type OpenArenaMode } from './modes.ts'
import type { Limits, OpenArenaSettings } from './settings.ts'

/** The most each limit can be; each may be 0, for none. */
export const LIMIT_MAX: Readonly<Limits> = { frags: 999, minutes: 180, captures: 99, rounds: 99 }

/** The limits a new server of each mode has, where they aren't the usual ones. */
const USUAL: Readonly<Limits> = { frags: 20, minutes: 15, captures: 8, rounds: 8 }
const LIMITS: Readonly<Record<OpenArenaMode, Partial<Limits>>> = {
  oaffa: {},
  oaduel: { frags: 0, minutes: 10 },
  oatdm: { frags: 50, minutes: 20 },
  oactf: { frags: 0, minutes: 20 },
  oaelim: { frags: 0, minutes: 20 }
}

export const defaultLimits = (mode: OpenArenaMode): Limits => ({ ...USUAL, ...LIMITS[mode] })

const LIMIT_NAMES: Readonly<Record<keyof Limits, string>> = {
  frags: 'frag limit',
  minutes: 'time limit',
  captures: 'capture limit',
  rounds: 'number of rounds'
}

/** Limits from disk or a page (untrusted), as a clean copy. Settings saved without them get the mode's own. */
export function validateLimits(data: unknown, mode: OpenArenaMode): Limits {
  if (data === undefined) return defaultLimits(mode)
  const given = (data ?? {}) as Partial<Record<keyof Limits, unknown>>
  const limit = (key: keyof Limits): number => {
    const value = given[key]
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > LIMIT_MAX[key])
      throw Error(`Choose a ${LIMIT_NAMES[key]} from 0 to ${LIMIT_MAX[key]}.`)
    return value
  }
  return { frags: limit('frags'), minutes: limit('minutes'), captures: limit('captures'), rounds: limit('rounds') }
}

/** A new server's settings, running `mode` on the first of its maps. */
export function defaults(mode: GameMode = 'oaffa'): OpenArenaSettings {
  const own = openArenaMode(mode)
  return {
    game: openarena.id,
    name: 'My OpenArena Server',
    ...startingMaps(own),
    slots: openarena.slots,
    port: openarena.port,
    lan: false,
    listed: false,
    joinPassword: '',
    folder: '',
    rotate: false,
    mode: own,
    limits: defaultLimits(own),
    bots: startingBots(own)
  }
}

/**
 * Checks settings from disk or a page (untrusted) and returns a clean copy, with a map and rotation their mode offers
 * (fitMaps): a mode change takes the server off the other mode's maps.
 */
export function validate(data: Record<string, unknown>): OpenArenaSettings {
  const common = commonSettings(data, ALL_MAPS)
  if (!isOpenArenaMode(data.mode)) throw Error("Choose one of OpenArena's modes.")
  return fitMaps({
    game: openarena.id,
    ...common,
    mode: data.mode,
    limits: validateLimits(data.limits, data.mode),
    bots: data.bots === undefined ? startingBots(data.mode) : validateBots(data.bots, common.slots)
  })
}
