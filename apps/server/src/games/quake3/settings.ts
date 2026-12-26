// What a Quake III Arena server has beyond the settings every game's server has: its mode and the limits a match ends
// at. Types only, so pages may import it; config.ts checks them.
import type { CommonSettings } from '../../shared/types.ts'
import type { Quake3Mode } from './modes.ts'

/** When a match ends, each 0 for no limit: `fraglimit`, `timelimit` and `capturelimit`. */
export type Limits = {
  frags: number
  minutes: number
  /** Flag captures, which only Capture the Flag counts. */
  captures: number
}

/** A Quake III Arena server's settings. `listed` also puts it on ioquake3's master server. */
export type Quake3Settings = CommonSettings & {
  game: 'quake3'
  mode: Quake3Mode
  limits: Limits
}

/** The game's files a folder holds: the full game (baseq3) or the free demo (demoq3). */
export type Edition = 'full' | 'demo'

/** What a Quake III Arena server's pages get beyond the common snapshot. */
export type Quake3View = {
  /** Which of the game's files its folder holds, or null for neither. */
  edition: Edition | null
}
