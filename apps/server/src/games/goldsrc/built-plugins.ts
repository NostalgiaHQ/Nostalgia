// AMX Mod X on a server of a game whose library we build: its modules, with gamedata measured for that library
// (native/build.py), and its plugins, which the bundle has beside the library. What else a mode of the game brings is in
// the game's own amxx.ts.
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from '../../shared/types.ts'
import { advertSprite, installAdvert } from '../../main/advert.ts'
import type { AdvertStore } from '../../main/advert-store.ts'
import { pictureOf } from '../../shared/advert-picture.ts'
import {
  type Addons,
  coreFiles,
  installGamedata,
  localAdminCvar,
  openAddons,
  writeLists,
  writeMapList
} from './amxx.ts'
import { announcerFiles, installAnnouncer } from './announcer.ts'
import type { GameLibrary } from './game-library.ts'
import { moduleFile } from './libraries.ts'
import { optionCvars } from './plugins.ts'
import type { Mod } from './query.ts'
import type { PluginSettings } from './settings.ts'

/** What a game's part of the bundle holds, and its servers load. */
export type BuiltPlugins = {
  mod: Mod
  library: GameLibrary
  /** The modules every server loads. */
  modules: readonly string[]
  catalog: readonly Plugin[]
  /** Plugins a mode brings, which no host switches. */
  modePlugins: readonly string[]
  /** The announcer's sounds (announcer.ts). */
  sounds: readonly string[]
  /** The bundle's file with the advertisement's spots on the game's maps. */
  spots: string
}

const gamedata = ({ library }: BuiltPlugins): string => `${library.folder}/gamedata`
/** A plugin's file in the bundle: this game's build of it. */
const pluginFile = ({ library }: BuiltPlugins, id: string): string => `${library.folder}/${id}.amxx`

/** The files a bundle needs to run AMX Mod X and the plugins on the game. */
export const builtFiles = (game: BuiltPlugins): string[] => [
  ...coreFiles(),
  ...game.modules.map(moduleFile),
  `${gamedata(game)}/common.games/master.games.txt`,
  `${gamedata(game)}/common.games/virtual.games/${game.mod}/offsets-common.txt`,
  `${gamedata(game)}/common.games/entities.games/${game.mod}/offsets-cbaseplayer.txt`,
  // The gamedata fits this library alone, which goes into the engine folder with it.
  `${game.library.folder}/${game.library.fileName()}`,
  ...[...game.catalog.map(plugin => plugin.id), ...game.modePlugins].map(id => pluginFile(game, id)),
  ...announcerFiles(game.sounds),
  advertSprite,
  game.spots
]

/**
 * amxx.cfg, which AMX Mod X runs on every map once its plugins have registered their variables: the host's choices, and
 * `lines` of the game's own.
 */
export function writeAmxxCfg(
  root: string,
  { mod, catalog }: Pick<BuiltPlugins, 'mod' | 'catalog'>,
  { amxx, localAdmin }: PluginSettings,
  lines: readonly string[]
): void {
  fs.writeFileSync(
    path.join(root, mod, 'addons/amxmodx/configs/amxx.cfg'),
    [localAdminCvar(localAdmin), ...optionCvars(catalog, amxx), ...lines, ''].join('\n')
  )
}

/**
 * Installs Metamod with AMX Mod X and these `plugins`, in this order, and returns the addons folder and the engine's
 * arguments that load them. `maps` are the server's, for the admin plugin and the advertisement, and `pictures` the
 * host's own for the latter. The game writes its amxx.cfg itself.
 */
export function installBuilt(
  root: string,
  bundle: string,
  game: BuiltPlugins,
  settings: PluginSettings,
  plugins: readonly string[],
  maps: readonly string[],
  pictures: AdvertStore | null
): { addons: Addons; args: string[] } {
  const { mod, library, modules, sounds, spots } = game
  const addons = openAddons(root, bundle, mod, modules)
  installGamedata(addons, path.join(bundle, gamedata(game)))
  installAnnouncer(root, bundle, mod, sounds)
  installAdvert({
    game: path.join(root, mod),
    bundle,
    spots,
    maps,
    picture: pictures?.read(pictureOf(settings.amxx.options))
  })
  writeMapList(addons, maps)
  for (const id of plugins) addons.copy(pluginFile(game, id), 'amxmodx/plugins')
  const args = writeLists(addons, {
    library: `dlls/${library.fileName()}`,
    modules,
    plugins: plugins.map(id => id + '.amxx')
  })
  return { addons, args }
}
