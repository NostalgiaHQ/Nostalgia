// Whether a folder holds Half-Life's own files, and which of its deathmatch maps.
import path from 'node:path'
import { isFile } from '../cs16/game-folder.ts'
import { mapsFor } from './maps.ts'
import type { HldmMode } from './modes.ts'

/** Files that show a folder holds Half-Life's game data. */
const FILES: readonly string[] = ['valve/gfx.wad', 'valve/liblist.gam']

/** The first of Half-Life's files the folder lacks. */
export const missingFile = (folder: string): string | undefined => FILES.find(file => !isFile(path.join(folder, file)))

export const hasGameData = (folder: string): boolean => !!folder && !missingFile(folder)

export const hasMap = (folder: string, map: string): boolean => isFile(path.join(folder, 'valve', 'maps', map + '.bsp'))

/**
 * The maps a server running `mode` can use on the files in `folder`: every map of the mode while there are none, as
 * before the download.
 */
export const mapsIn = (folder: string, mode: HldmMode): string[] =>
  mapsFor(mode).filter(map => !hasGameData(folder) || hasMap(folder, map))
