// Whether a folder holds Valve's game data for Counter-Strike. Like goldsrc/game-folder.ts, with nothing but Node's own
// imports behind it.
import { holds } from '../goldsrc/game-folder.ts'

/** Files that show a folder holds Half-Life's and Counter-Strike's game data. */
export const gameFiles: readonly string[] = ['valve/gfx.wad', 'cstrike/liblist.gam']

/** The folder holds valve and cstrike. */
export const hasGameData = (folder: string): boolean => holds(folder, gameFiles)
