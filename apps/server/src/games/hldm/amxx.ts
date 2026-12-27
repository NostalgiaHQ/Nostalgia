// AMX Mod X on a Half-Life Deathmatch server: its modules, with gamedata measured for our own game library
// (native/halflife_gamedata.py), and its plugins, which the bundle has beside that library.
import fs from 'node:fs'
import path from 'node:path'
import {
  coreFiles,
  inBundle,
  installGamedata,
  localAdminCvar,
  openAddons,
  writeLists,
  writeMapList
} from '../goldsrc/amxx.ts'
import { announcerFiles, installAnnouncer, KILL_SOUNDS } from '../goldsrc/announcer.ts'
import { moduleFile } from '../goldsrc/libraries.ts'
import { optionCvars } from '../goldsrc/plugins.ts'
import type { PluginSettings } from '../goldsrc/settings.ts'
import { BUNDLE_FOLDER, libraryName } from './library.ts'
import { catalog } from './plugins.ts'

/** The modules every server loads. */
export const MODULES = ['engine', 'fakemeta', 'fun', 'hamsandwich'] as const

const GAMEDATA = `${BUNDLE_FOLDER}/gamedata`
/** A plugin's file in the bundle: this game's build of it. */
const pluginFile = (id: string): string => `${BUNDLE_FOLDER}/${id}.amxx`

/** The files a bundle needs to run AMX Mod X and the plugins on Half-Life. */
export const required = (): string[] => [
  ...coreFiles(),
  ...MODULES.map(moduleFile),
  `${GAMEDATA}/common.games/master.games.txt`,
  `${GAMEDATA}/common.games/virtual.games/valve/offsets-common.txt`,
  `${GAMEDATA}/common.games/entities.games/valve/offsets-cbaseplayer.txt`,
  // The gamedata fits this library alone, which goes into the engine folder with it.
  `${BUNDLE_FOLDER}/${libraryName()}`,
  ...catalog.map(plugin => pluginFile(plugin.id)),
  ...announcerFiles(KILL_SOUNDS)
]

/** Whether this bundle can run AMX Mod X on Half-Life. */
export const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

/** amxx.cfg, which AMX Mod X runs on every map once its plugins have registered their variables. */
export function writeAmxxConfig(root: string, { amxx, localAdmin }: PluginSettings): void {
  fs.writeFileSync(
    path.join(root, 'valve/addons/amxmodx/configs/amxx.cfg'),
    [localAdminCvar(localAdmin), ...optionCvars(catalog, amxx), ''].join('\n')
  )
}

/**
 * Installs Metamod and AMX Mod X with the chosen plugins, and returns the engine's arguments that load them: none where
 * plugins are off, as on a system AMX Mod X isn't built for. `maps` are the server's, for the admin plugin.
 */
export function prepare(
  root: string,
  bundle: string | null,
  settings: PluginSettings,
  maps: readonly string[] = []
): string[] {
  const { enabled, plugins } = settings.amxx
  if (!enabled) return []
  if (!available(bundle))
    throw Error('Required AMX Mod X files are missing. Reinstall Nostalgia Server or run npm run build:amxx.')
  const addons = openAddons(root, bundle, 'valve', MODULES)
  installGamedata(addons, path.join(bundle, GAMEDATA))
  installAnnouncer(root, bundle, 'valve', KILL_SOUNDS)
  writeMapList(addons, maps)
  writeAmxxConfig(root, settings)
  for (const id of plugins) addons.copy(pluginFile(id), 'amxmodx/plugins')
  return writeLists(addons, {
    library: `dlls/${libraryName()}`,
    modules: MODULES,
    plugins: plugins.map(id => id + '.amxx')
  })
}
