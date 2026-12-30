// Whether a folder holds Day of Defeat's own files, and which of its maps.
import { gameData } from '../goldsrc/game-folder.ts'
import { ALL_MAPS } from './maps.ts'

const data = gameData('dod', ['valve/gfx.wad', 'dod/gfx.wad', 'dod/liblist.gam'], 'Day of Defeat', 'valve and dod')
export const { hasGameData, checkData } = data

/** The maps a server can use on the files in `folder`: every one while there are none, as before the download. */
export const mapsIn = (folder: string): string[] => data.mapsThere(folder, ALL_MAPS)
