// Metamod and AMX Mod X in a GoldSrc game's engine folder: the libraries, the gamedata that fits the game's own
// library, and the lists of what they load. Which modules and plugins a server runs is its game's to say
// (cs16/amxx.ts, built-launch.ts).
import fs from 'node:fs'
import path from 'node:path'
import { managedAddons } from './addons.ts'
import { library, metamodPlatform, moduleFile } from './libraries.ts'
import type { Mod } from './query.ts'

/** The systems native/build.py builds AMX Mod X for, as platform-arch. */
export const builtFor = ['darwin-arm64', 'linux-x64', 'win32-x64']
export const supported = builtFor.includes(process.platform + '-' + process.arch)
/** The bundle's folder under build/ in a checkout and under the app's resources: amxx-darwin-arm64, amxx-win32-x64… */
export const bundleName = 'amxx-' + process.platform + '-' + process.arch

const FOLDERS = [
  'metamod/dlls',
  'amxmodx/dlls',
  'amxmodx/configs',
  'amxmodx/modules',
  'amxmodx/plugins',
  'amxmodx/logs',
  'amxmodx/data/lang'
]

/** The bundle's files that load every other: Metamod and AMX Mod X's core. */
export const coreFiles = (): string[] => [library('metamod'), library('amxmodx')]

/** Whether the bundle has all of these files. */
export const inBundle = (bundle: string | null, files: readonly string[]): bundle is string =>
  !!bundle && files.every(file => fs.statSync(path.join(bundle, file), { throwIfNoEntry: false })?.isFile())

/** A game's addons folder, open for this start's files. */
export interface Addons {
  folder: string
  /** Writes a file of the folder, with a line end after it. */
  write(file: string, contents: string): void
  /** Copies a file of the bundle into one of these folders, under its own name. */
  copy(file: string, folder: string): void
}

/** Makes a game's addons folder with Metamod, AMX Mod X's core and these modules in it. */
export function openAddons(root: string, bundle: string, mod: Mod, modules: readonly string[]): Addons {
  const folder = managedAddons(root, mod)
  for (const dir of FOLDERS) fs.mkdirSync(path.join(folder, dir), { recursive: true })
  const copy = (file: string, to: string) =>
    fs.copyFileSync(path.join(bundle, file), path.join(folder, to, path.basename(file)))
  copy(library('metamod'), 'metamod/dlls')
  copy(library('amxmodx'), 'amxmodx/dlls')
  for (const name of modules) copy(moduleFile(name), 'amxmodx/modules')
  return { folder, copy, write: (file, contents) => fs.writeFileSync(path.join(folder, file), contents + '\n') }
}

/**
 * Installs the gamedata in `from`, or none for null. The folder is replaced, so files a newer bundle no longer ships
 * don't linger. Offsets measured for another game library would read the wrong fields: without gamedata, modules
 * report that they find none.
 */
export function installGamedata({ folder }: Addons, from: string | null): void {
  const to = path.join(folder, 'amxmodx/data/gamedata')
  fs.rmSync(to, { recursive: true, force: true })
  if (from) fs.cpSync(from, to, { recursive: true })
}

/** What a server loads: the game's library, by its place in the game's folder, then modules and plugins in order. */
export interface Loaded {
  library: string
  modules: readonly string[]
  plugins: readonly string[]
  /** More lines of AMX Mod X's core.ini. */
  core?: readonly string[]
}

/** Writes the lists Metamod and AMX Mod X read, and returns the engine's arguments that load them. */
export function writeLists({ write }: Addons, { library: game, modules, plugins, core = [] }: Loaded): string[] {
  write('metamod/config.ini', 'gamedll ' + game)
  write('metamod/plugins.ini', `${metamodPlatform()} addons/amxmodx/dlls/${library('amxmodx')}`)
  // 65536 disables the upstream bytecode optimizer on this interpreter.
  write('amxmodx/configs/core.ini', ['optimizer 65536', ...core].join('\n'))
  write('amxmodx/configs/modules.ini', [...new Set(modules)].join('\n'))
  write('amxmodx/configs/plugins.ini', plugins.join('\n'))
  return ['-dll', 'addons/metamod/dlls/' + library('metamod')]
}

/** The admin plugin's list of the server's maps, under amxmodx/data. */
export const mapList = 'nostalgia_maplist.ini'

export const writeMapList = ({ write }: Addons, maps: readonly string[]): void =>
  write(
    'amxmodx/data/' + mapList,
    ['; Written by Nostalgia Server: the maps admins can change to and vote on.', ...maps].join('\n')
  )

/** The admin plugin's variable that makes players on the server's own computer admins, for amxx.cfg. */
export const localAdminCvar = (on: boolean): string => `nostalgia_local_admin ${on ? 1 : 0}`
