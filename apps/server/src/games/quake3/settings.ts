// What a Quake III Arena server has beyond the settings every game's server has: its mode, the limits a match ends
// at, and its bots. Pages import it, so it holds types and names only; config.ts checks them.
import type { CommonSettings } from '../../shared/types.ts'
import type { BotSettings } from '../bots.ts'
import type { Quake3Mode } from './modes.ts'

/** When a match ends, each 0 for no limit: `fraglimit`, `timelimit` and `capturelimit`. */
export type Limits = {
  frags: number
  minutes: number
  /** Flag captures, which only Capture the Flag counts. */
  captures: number
}

/**
 * Where players get the full game's main pack (pak0.pk3), the one file that is sold: from this server, or each their
 * own copy. The other packs, and the demo's, always come from the server.
 */
export const PLAYER_FILES = ['server', 'own'] as const
export type PlayerFiles = (typeof PLAYER_FILES)[number]

/** A Quake III Arena server's settings. */
export type Quake3Settings = CommonSettings & {
  game: 'quake3'
  mode: Quake3Mode
  limits: Limits
  playerFiles: PlayerFiles
  bots: BotSettings
}

/** The game's files a folder holds: the full game (baseq3) or the free demo (demoq3). */
export type Edition = 'full' | 'demo'

/** What a Quake III Arena server's pages get beyond the common snapshot. */
export type Quake3View = {
  /** Which of the game's files its folder holds, or null for neither. */
  edition: Edition | null
}
