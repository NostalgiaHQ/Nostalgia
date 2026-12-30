// A Quake III Arena server's settings: a new server's, and the check of those from disk or a page.
import type { GameMode } from '../../shared/modes.ts'
import { validateBots } from '../bots.ts'
import { commonSettings } from '../settings.ts'
import { startingBots } from './bots.ts'
import { quake3 } from './game.ts'
import { ALL_MAPS, fitMaps, startingMaps } from './maps.ts'
import { isQuake3Mode, type Quake3Mode, quake3Mode } from './modes.ts'
import { type Limits, PLAYER_FILES, type PlayerFiles, type Quake3Settings } from './settings.ts'

/** The most each limit can be; each may be 0, for none. */
export const LIMIT_MAX: Readonly<Limits> = { frags: 999, minutes: 180, captures: 99 }

/** The limits a new server of each mode has. */
const LIMITS: Readonly<Record<Quake3Mode, Limits>> = {
  q3ffa: { frags: 20, minutes: 15, captures: 8 },
  q3tdm: { frags: 50, minutes: 20, captures: 8 },
  q3duel: { frags: 0, minutes: 10, captures: 8 },
  q3ctf: { frags: 0, minutes: 20, captures: 8 }
}

export const defaultLimits = (mode: Quake3Mode): Limits => ({ ...LIMITS[mode] })

const LIMIT_NAMES: Readonly<Record<keyof Limits, string>> = {
  frags: 'frag limit',
  minutes: 'time limit',
  captures: 'capture limit'
}

/** Limits from disk or a page (untrusted), as a clean copy. Settings saved without them get the mode's own. */
export function validateLimits(data: unknown, mode: Quake3Mode): Limits {
  if (data === undefined) return defaultLimits(mode)
  const given = (data ?? {}) as Partial<Record<keyof Limits, unknown>>
  const limit = (key: keyof Limits): number => {
    const value = given[key]
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > LIMIT_MAX[key])
      throw Error(`Choose a ${LIMIT_NAMES[key]} from 0 to ${LIMIT_MAX[key]}.`)
    return value
  }
  return { frags: limit('frags'), minutes: limit('minutes'), captures: limit('captures') }
}

/** Where players get the full game, from disk or a page (untrusted). Settings saved without it get the usual one. */
function validatePlayerFiles(data: unknown): PlayerFiles {
  const files = PLAYER_FILES.find(known => known === (data === undefined ? 'server' : data))
  if (!files) throw Error("Choose where players get the full game's files.")
  return files
}

/** A new server's settings, running `mode` on the first of the maps it offers. */
export function defaults(mode: GameMode = 'q3ffa'): Quake3Settings {
  const own = quake3Mode(mode)
  return {
    game: quake3.id,
    name: 'My Quake 3 Server',
    ...startingMaps(own),
    slots: quake3.slots,
    port: quake3.port,
    lan: false,
    listed: false,
    joinPassword: '',
    folder: '',
    rotate: false,
    mode: own,
    limits: defaultLimits(own),
    playerFiles: 'server',
    bots: startingBots(own)
  }
}

/**
 * Checks settings from disk or a page (untrusted) and returns a clean copy, with a map and rotation their mode offers
 * (fitMaps): a mode change takes the server off the other mode's maps.
 */
export function validate(data: Record<string, unknown>): Quake3Settings {
  const common = commonSettings(data, ALL_MAPS)
  if (!isQuake3Mode(data.mode)) throw Error("Choose one of Quake III Arena's modes.")
  return fitMaps({
    game: quake3.id,
    ...common,
    mode: data.mode,
    limits: validateLimits(data.limits, data.mode),
    playerFiles: validatePlayerFiles(data.playerFiles),
    bots: data.bots === undefined ? startingBots(data.mode) : validateBots(data.bots, common.slots)
  })
}
