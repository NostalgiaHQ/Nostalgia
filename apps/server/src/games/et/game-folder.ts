// Whether a folder holds Wolfenstein: Enemy Territory's files: its four packs, each of the size it was released with, so a
// copy that was cut short is told before a server starts on it. A download checks what they hold (download.ts).
import fs from 'node:fs'
import path from 'node:path'
import { ET_PACKS, type KnownFile } from '../../../../../packages/protocol/src/etFiles.ts'

/** The folder the game keeps its files in, inside the game folder. */
export const BASE_GAME = 'etmain'

/** What keeps `folder` from being the game's, as a host reads it, or null when all of `packs` are there. */
export function dataProblem(folder: string, packs: readonly KnownFile[] = ET_PACKS): string | null {
  const sizes = packs.map(({ name, size }) => {
    const stat = fs.statSync(path.join(folder, BASE_GAME, name), { throwIfNoEntry: false })
    return { file: `${BASE_GAME}/${name}`, wanted: size, size: stat?.isFile() ? stat.size : null }
  })
  const missing = sizes.filter(({ size }) => size === null).map(({ file }) => file)
  if (missing.length)
    return `Missing ${missing.join(', ')}. Choose the folder that holds ${BASE_GAME}, or download the game.`
  const wrong = sizes.filter(({ size, wanted }) => size !== wanted).map(({ file }) => file)
  if (!wrong.length) return null
  return `Not the game's own, by the size: ${wrong.join(', ')}. The copy may have been cut short. Copy the game's files again, or download the game.`
}

/** The folder holds etmain, with the game's packs. */
export const hasGameData = (folder: string): boolean => !!folder && dataProblem(folder) === null

/** Throws what keeps a server from running on the files in `folder`. */
export function checkData(folder: string): void {
  if (!folder) throw Error('Choose the folder with the game files first, under Game files.')
  const problem = dataProblem(folder)
  if (problem) throw Error(problem)
}
