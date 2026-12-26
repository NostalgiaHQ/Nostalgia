// Whether a folder holds Quake III Arena's files, and which: the full game or the free demo. A module with nothing but
// Node's own imports and the packs' names.
import fs from 'node:fs'
import path from 'node:path'
import { MAIN_PACK, PATCH_PACKS } from '../../../../../packages/protocol/src/quake3Files.ts'
import type { Edition } from './settings.ts'

/** The folder each edition keeps its files in, which is also the engine's `com_basegame` for it. */
export const BASE_GAME: Readonly<Record<Edition, string>> = { full: 'baseq3', demo: 'demoq3' }

/** An edition's first pack, with its maps. The demo has no other. */
export const PACK = 'pak0.pk3'

const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

/** The full game's packs, all of which ioquake3's server needs to start on it. */
const FULL_PACKS = [MAIN_PACK, ...PATCH_PACKS].map(pack => pack.name)

/** The full game's packs that `folder` lacks. */
export const missingPacks = (folder: string): string[] =>
  FULL_PACKS.filter(name => !isFile(path.join(folder, BASE_GAME.full, name)))

/**
 * Which of the game's files `folder` holds: the full game where it has both, or null for neither. A full game that
 * lacks some of its packs doesn't count: no server starts on it.
 */
export function editionIn(folder: string): Edition | null {
  if (!folder) return null
  if (!missingPacks(folder).length) return 'full'
  return isFile(path.join(folder, BASE_GAME.demo, PACK)) ? 'demo' : null
}

/** The folder holds baseq3 or demoq3, with its packs. */
export const hasGameData = (folder: string): boolean => editionIn(folder) !== null
