// Whether a folder holds Half-Life's own files, and which of its deathmatch maps.
import path from 'node:path'
import { isFile } from '../cs16/game-folder.ts'
import { ALL_MAPS } from './maps.ts'

/** Files that show a folder holds Half-Life's game data. */
const FILES: readonly string[] = ['valve/gfx.wad', 'valve/liblist.gam']

/** The first of Half-Life's files the folder lacks. */
export const missingFile = (folder: string): string | undefined => FILES.find(file => !isFile(path.join(folder, file)))

export const hasGameData = (folder: string): boolean => !!folder && !missingFile(folder)

export const hasMap = (folder: string, map: string): boolean => isFile(path.join(folder, 'valve', 'maps', map + '.bsp'))

/** The maps a server can run on the files in `folder`: every map while there are none, as before the download. */
export const mapsIn = (folder: string): string[] => ALL_MAPS.filter(map => !hasGameData(folder) || hasMap(folder, map))
