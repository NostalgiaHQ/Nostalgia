// AMX Mod X on a Half-Life Deathmatch server: its modules, with gamedata measured for our own game library
// (native/halflife_gamedata.py), which the bundle has beside that library.
import fs from 'node:fs'
import path from 'node:path'
import { coreFiles, inBundle, installGamedata, openAddons, writeLists } from '../goldsrc/amxx.ts'
import { moduleFile } from '../goldsrc/libraries.ts'
import { BUNDLE_FOLDER, libraryName } from './library.ts'

/** The modules every server loads. */
export const MODULES = ['engine', 'fakemeta', 'fun', 'hamsandwich'] as const

const GAMEDATA = `${BUNDLE_FOLDER}/gamedata`
/** The files a bundle needs to run AMX Mod X on Half-Life. */
export const required = (): string[] => [
  ...coreFiles(),
  ...MODULES.map(moduleFile),
  `${GAMEDATA}/common.games/master.games.txt`,
  `${GAMEDATA}/common.games/virtual.games/valve/offsets-common.txt`,
  `${GAMEDATA}/common.games/entities.games/valve/offsets-cbaseplayer.txt`,
  // The gamedata fits this library alone, which goes into the engine folder with it.
  `${BUNDLE_FOLDER}/${libraryName()}`
]

/** Whether this bundle can run AMX Mod X on Half-Life. */
export const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

/** Installs Metamod and AMX Mod X with these plugins, and returns the engine's arguments that load them. */
export function prepare(root: string, bundle: string, plugins: readonly string[] = []): string[] {
  const addons = openAddons(root, bundle, 'valve', MODULES)
  installGamedata(addons, path.join(bundle, GAMEDATA))
  for (const file of plugins) addons.copy(file, 'amxmodx/plugins')
  fs.writeFileSync(path.join(addons.folder, 'amxmodx/configs/amxx.cfg'), '')
  return writeLists(addons, { library: `dlls/${libraryName()}`, modules: MODULES, plugins })
}
