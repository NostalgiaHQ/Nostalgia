// What a Day of Defeat server has beyond the settings every game's server has: its mode, the game's
// rules, its bots, and its plugins and admins.
// Pages import it, so it holds types only; config.ts checks them.
import type { CommonSettings } from '../../shared/types.ts'
import type { PluginSettings, PluginView } from '../goldsrc/settings.ts'
import type { BotSettings } from '../bots.ts'
import type { DodMode } from './modes.ts'

/** The kinds of soldier a host can limit. Riflemen have no limit, so nobody is ever left without a class. */
export type DodRole = 'assault' | 'support' | 'snipers' | 'machineGunners' | 'rockets'

/** The game's rules a host can change, saved with the server and applied as console variables. */
export type DodRules = {
  /** A map ends after these, 0 for no limit. */
  minutes: number
  /** Team Deathmatch: a map ends when a side has killed this many, 0 for no limit. */
  kills: number
  /** Players can hurt their own team. */
  friendlyFire: boolean
  /** The third team mate a player kills in a row gets them kicked. */
  kickTeamKillers: boolean
  /** Nobody can join a team that is two players ahead. */
  evenTeams: boolean
  /** The dead watch their own team only. */
  teamCamera: boolean
  footsteps: boolean
  /** The most players each class of a role may have: -1 for no limit, 0 for none. */
  classes: Record<DodRole, number>
}

/** A Day of Defeat server's settings. `listed` also puts it on Xash3D's master servers. */
export type DodSettings = CommonSettings &
  PluginSettings & {
    game: 'dod'
    mode: DodMode
    rules: DodRules
    bots: BotSettings
  }

/** What a Day of Defeat server's pages get beyond the common snapshot. */
export type DodView = PluginView & {
  /** This build has the game's server library. */
  gameLibrary: boolean
  /** This build has the game's bots. */
  botsAvailable: boolean
}
