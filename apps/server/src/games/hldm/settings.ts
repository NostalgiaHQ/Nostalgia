// What a Half-Life Deathmatch server has beyond the settings every game's server has: its mode, the
// game's rules, its bots, and its plugins and admins.
// Pages import it, so it holds types only; config.ts checks them.
import type { CommonSettings } from '../../shared/types.ts'
import type { PluginSettings, PluginView } from '../goldsrc/settings.ts'
import type { BotSettings } from '../bots.ts'
import type { HldmMode } from './modes.ts'

/** The game's rules a host can change, saved with the server and applied as console variables. */
export type HldmRules = {
  /** A match ends at these, each 0 for no limit. */
  frags: number
  minutes: number
  /** Team Deathmatch only: players can hurt their own team. */
  friendlyFire: boolean
  /** The harder a fall, the more it hurts. Off, any bad fall costs 10 health. */
  fallDamage: boolean
  /** A weapon stays where it lies when a player takes it. */
  weaponStay: boolean
  flashlight: boolean
  footsteps: boolean
  /** The dead come back by themselves. Off, they wait until they press fire. */
  forceRespawn: boolean
}

/** A Half-Life Deathmatch server's settings. `listed` also puts it on Xash3D's master servers. */
export type HldmSettings = CommonSettings &
  PluginSettings & {
    game: 'hldm'
    mode: HldmMode
    rules: HldmRules
    bots: BotSettings
  }

/** What a Half-Life Deathmatch server's pages get beyond the common snapshot. */
export type HldmView = PluginView & {
  /** This build has the game's server library. */
  gameLibrary: boolean
  /** This build has the game's bots. */
  botsAvailable: boolean
}
