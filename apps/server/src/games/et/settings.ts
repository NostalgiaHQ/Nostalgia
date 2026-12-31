// What a Wolfenstein: Enemy Territory server has beyond the settings every game's server has: its mode, the game's
// rules, and its bots. Pages import it, so it holds types and plain numbers only; config.ts checks them.
import type { CommonSettings } from '../../shared/types.ts'
import type { BotSettings } from '../bots.ts'
import type { EtMode } from './modes.ts'

/** The port the game's servers usually have, and the players a new one takes. */
export const PORT = 27960
export const SLOTS = 16

/** The heavy weapons a host can limit, each for both sides. */
export type EtWeapon = 'rockets' | 'mortars' | 'machineGuns' | 'flamethrowers'

/** The game's rules a host can change, saved with the server and applied as console variables. */
export type EtRules = {
  /** The attackers have these to finish a map, 0 for the map's own. */
  minutes: number
  /** Players can hurt their own team. */
  friendlyFire: boolean
  /** Nobody can join the larger team. */
  evenTeams: boolean
  /** Players can call a vote, for another map or a new match. */
  votes: boolean
  /** The seconds before each match in which players join and pick a class. */
  warmup: number
  /** The most of each weapon a team may carry: -1 for no limit, 0 for none. */
  weapons: Record<EtWeapon, number>
}

/** A Wolfenstein: Enemy Territory server's settings. `listed` puts it on Nostalgia's list only. */
export type EtSettings = CommonSettings & {
  game: 'et'
  mode: EtMode
  rules: EtRules
  bots: BotSettings
}

/** What its pages get beyond the common snapshot: nothing. */
export type EtView = Record<never, never>
