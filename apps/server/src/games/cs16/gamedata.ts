// The gamedata AMX Mod X reads Counter-Strike's players with, and whether it fits the game library a server runs: it is
// measured for one revision of ReGameDLL.
import fs from 'node:fs'
import path from 'node:path'
import { build } from '../../main/runtime.ts'

// Gamedata the core and its modules read, under amxmodx/data in both the bundle and the server. The whole folder is
// installed. These files must be in it. Its offsets fit one ReGameDLL revision, which regamedll.txt names.
export const gamedata = [
  'gamedata/common.games/master.games.txt',
  'gamedata/common.games/virtual.games/cstrike/offsets-common.txt',
  'gamedata/common.games/entities.games/cstrike/offsets-cbaseplayer.txt'
]
// The game library this platform's engine runs, which the gamedata is measured for and Metamod loads.
export const gameLibrary = 'cstrike/dlls/' + (build?.[3] ?? 'cs_arm64.dylib')

/** The ReGameDLL commit a game library names in its "Build from" line, or null when it names none. */
export function gameRevision(library: string): string | null {
  const contents = fs.readFileSync(library, 'latin1')
  return /ReGameDLL_CS\/commit\/([0-9a-f]{7,40})\b/.exec(contents)?.[1] ?? null
}

/** Whether the server's game library was built from the ReGameDLL revision the bundle's gamedata was measured for. */
export function gamedataFits(root: string, bundle: string): boolean {
  const library = path.join(root, gameLibrary)
  if (!fs.existsSync(library)) return false
  const revision = gameRevision(library)
  const measured = fs.readFileSync(path.join(bundle, 'regamedll.txt'), 'utf8').trim()
  return !!revision && measured.startsWith(revision)
}

/**
 * Whether the server's game library was built from another ReGameDLL revision than the bundle's gamedata. Modules then
 * get no gamedata, so plugins that read player data, such as the rules plugin's buy checks, can't work. False while
 * the game library or the bundle is missing, since there is nothing to compare.
 */
export function gamedataMismatch(root: string, bundle: string | null): boolean {
  if (!bundle || !fs.existsSync(path.join(root, gameLibrary)) || !fs.existsSync(path.join(bundle, 'regamedll.txt')))
    return false
  return !gamedataFits(root, bundle)
}
