// Whether a folder holds OpenArena's files as Nostalgia packs them (packs-pin.ts). Every pack has to be there, as a player
// needs the pack of the map the server is on.
import fs from 'node:fs'
import path from 'node:path'
import { type PacksPin, PACKS_PIN } from './packs-pin.ts'

/** The folder the game keeps its files in, which is also the engine's `com_basegame`. */
export const BASE_GAME = 'baseoa'

/** The packs `folder` lacks. One of another size is another release's, or cut short. */
export const missingPacks = (folder: string, pin: PacksPin = PACKS_PIN): string[] =>
  Object.entries(pin.files)
    .filter(([name, { size }]) => {
      const stat = fs.statSync(path.join(folder, BASE_GAME, name), { throwIfNoEntry: false })
      return !stat?.isFile() || stat.size !== size
    })
    .map(([name]) => name)

export const hasGameData = (folder: string): boolean => folder !== '' && missingPacks(folder).length === 0
