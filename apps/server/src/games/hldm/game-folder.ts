// Whether a folder holds Half-Life's own files, and which of its deathmatch maps.
import { gameData } from '../goldsrc/game-folder.ts'
import { mapsFor } from './maps.ts'
import type { HldmMode } from './modes.ts'

const data = gameData('valve', ['valve/gfx.wad', 'valve/liblist.gam'], 'Half-Life', 'valve')
export const { hasGameData, checkData } = data

/**
 * The maps a server running `mode` can use on the files in `folder`: every map of the mode while there are none, as
 * before the download.
 */
export const mapsIn = (folder: string, mode: HldmMode): string[] => data.mapsThere(folder, mapsFor(mode))
