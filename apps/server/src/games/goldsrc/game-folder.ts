// Whether a folder holds a GoldSrc game's own files, and which of its maps. A module with nothing but Node's own imports,
// so SteamCMD's runner (steam.ts) and Nostalgia's game client can check a folder without loading the launch code.
import fs from 'node:fs'
import path from 'node:path'
import type { Mod } from './query.ts'

export const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

/** The folder holds all of these files. */
export const holds = (folder: string, files: readonly string[]): boolean =>
  !!folder && files.every(file => isFile(path.join(folder, file)))

export type GameData = {
  hasGameData(folder: string): boolean
  hasMap(folder: string, map: string): boolean
  /** Those of `maps` a server can use on the files in `folder`: all while there are none, as before the download. */
  mapsThere(folder: string, maps: readonly string[]): string[]
  /** Checks the game's files are in `folder`, and `map` with them. Throws what is missing. */
  checkData(folder: string, map: string): void
}

/**
 * A game's own files: `files` show a folder holds them, `name` is the game's, and `parent` what a host is told to choose
 * the parent folder of.
 */
export function gameData(mod: Mod, files: readonly string[], name: string, parent: string): GameData {
  const hasGameData = (folder: string) => holds(folder, files)
  const hasMap = (folder: string, map: string) => isFile(path.join(folder, mod, 'maps', map + '.bsp'))
  return {
    hasGameData,
    hasMap,
    mapsThere: (folder, maps) => maps.filter(map => !hasGameData(folder) || hasMap(folder, map)),
    checkData(folder, map) {
      if (!folder) throw Error('Choose the folder with the game files first, under Game files.')
      const missing = files.find(file => !isFile(path.join(folder, file)))
      if (missing) throw Error(`Missing ${missing}. Choose the parent folder of ${parent}.`)
      if (!hasMap(folder, map)) throw Error(`This copy of ${name} has no ${map}.`)
    }
  }
}
