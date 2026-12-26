// Whether a folder holds Quake III Arena's files, and which: the full game or the free demo. A module with nothing but
// Node's own imports.
import fs from 'node:fs'
import path from 'node:path'
import type { Edition } from './settings.ts'

/** The folder each edition keeps its files in, which is also the engine's `com_basegame` for it. */
export const BASE_GAME: Readonly<Record<Edition, string>> = { full: 'baseq3', demo: 'demoq3' }

/** The file that shows a folder holds an edition's files: its first pack, with the maps. */
export const PACK = 'pak0.pk3'

const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

/** Which of the game's files `folder` holds: the full game where it has both, or null for neither. */
export function editionIn(folder: string): Edition | null {
  if (!folder) return null
  return (['full', 'demo'] as const).find(edition => isFile(path.join(folder, BASE_GAME[edition], PACK))) ?? null
}

/** The folder holds baseq3 or demoq3, with its pack. */
export const hasGameData = (folder: string): boolean => editionIn(folder) !== null
