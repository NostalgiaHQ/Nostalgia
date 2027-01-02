// The controller's part of a server of a game whose library we build: its maps, its plugins and admins, and what its
// pages are told. What sets the game apart is `BuiltControl`.
import path from 'node:path'
import type { Settings } from '../../shared/games.ts'
import type { GameMode } from '../../shared/modes.ts'
import type { AdvertStore } from '../../main/advert-store.ts'
import type { Plugin } from '../../shared/types.ts'
import type { BotSettings } from '../bots.ts'
import type { ControlHost, GameControl, Launch } from '../driver.ts'
import type { TeamInfo } from '../game.ts'
import { adminControl } from './admin-control.ts'
import { advertControl } from './advert-control.ts'
import type { GameLibrary } from './game-library.ts'
import { lockedPlugins, requiredOf } from './plugin-settings.ts'
import type { Mod } from './query.ts'
import type { PluginSettings } from './settings.ts'

/** The settings of a server of such a game. */
export type BuiltSettings = Extract<Settings, PluginSettings & { mode: GameMode; bots: BotSettings }>

export type BuiltControl<S extends BuiltSettings> = {
  mod: Mod
  /** The game's name in "has no bots for". */
  name: string
  library: GameLibrary
  catalog: Plugin[]
  /** The bundle's file with the advertisement's spots on its maps. */
  spots: string
  /** Where its host can move players, in any mode. */
  teams: readonly TeamInfo[]
  plan(settings: S, root: string, bundle: string | null, pictures: AdvertStore): Launch
  /** The maps a server with these settings can run now. */
  mapsIn(settings: S): string[]
  checkData(folder: string, map: string): void
  /** Whether the bundle can run AMX Mod X on the game, and has its bots. */
  available(bundle: string | null): boolean
  botsAvailable(bundle: string | null): boolean
}

export function builtControl<S extends BuiltSettings>(host: ControlHost<S>, game: BuiltControl<S>): GameControl<S> {
  const { root, bundle } = host
  const { mod, catalog } = game
  const admins = adminControl(
    host,
    mod,
    game.teams.map(team => team.id)
  )
  const adverts = advertControl(host, game.spots)
  return {
    plan: settings => game.plan(settings, root, bundle, adverts.pictures),
    maps: game.mapsIn,
    checkMap: (settings, map) => game.checkData(settings.folder, map),
    served: () => ({ own: path.join(root, mod), pack: null }),
    view: () => ({
      gameLibrary: game.library.has(root, bundle),
      catalog,
      amxxAvailable: game.available(bundle),
      advertMaps: adverts.maps(),
      botsAvailable: game.botsAvailable(bundle)
    }),
    ...lockedPlugins(host, requiredOf(catalog)),
    // The game picks its rules, with teams or without, as it starts, and AMX Mod X its plugins.
    startup: settings => [settings.mode, settings.amxx],
    check(next) {
      adverts.check(next)
      if (next.amxx.enabled && !game.available(bundle)) throw Error('AMX Mod X is unavailable in this build.')
      if (next.bots.enabled && !(next.amxx.enabled && game.botsAvailable(bundle)))
        throw Error(`This build of Nostalgia Server has no bots for ${game.name}.`)
    },
    saved: () => adverts.pictures.clean(),
    state: admins.state,
    handlers: { ...admins.handlers, ...adverts.handlers }
  }
}
