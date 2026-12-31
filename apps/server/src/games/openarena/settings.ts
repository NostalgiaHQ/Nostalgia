// What an OpenArena server has beyond the settings every game's server has: its mode, the limits a match ends at, and its
// bots. Pages import it, so it holds types only; config.ts checks them.
import type { CommonSettings } from '../../shared/types.ts'
import type { BotSettings } from '../bots.ts'
import type { OpenArenaMode } from './modes.ts'

/** When a match ends, each 0 for no limit. A mode that doesn't count one of them keeps it for when the mode changes. */
export type Limits = {
  frags: number
  minutes: number
  /** Flag captures, in Capture the Flag. */
  captures: number
  /** Rounds a team wins, in Elimination. */
  rounds: number
}

/** An OpenArena server's settings. */
export type OpenArenaSettings = CommonSettings & {
  game: 'openarena'
  mode: OpenArenaMode
  limits: Limits
  bots: BotSettings
}

/** What an OpenArena server's pages get beyond the common snapshot: nothing. */
export type OpenArenaView = Record<never, never>
