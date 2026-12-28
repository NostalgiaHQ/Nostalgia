import fs from 'node:fs'
import path from 'node:path'
import type { Mod } from './query.ts'

/** The file that marks an engine's addons folder as Nostalgia Server's. */
export const MARKER = '.nostalgia'

/**
 * The addons folder of a game in the engine folder, where Nostalgia Server installs Metamod, AMX Mod X and YaPB. Made
 * and marked as Nostalgia Server's when missing. Each server owns its engine root, so nothing is written into the
 * shared game data. A folder Nostalgia Server didn't make is refused, so its files are never overwritten.
 */
export function managedAddons(root: string, mod: Mod): string {
  const addons = path.join(root, mod, 'addons')
  const marker = path.join(addons, MARKER)
  if (!fs.existsSync(addons)) {
    fs.mkdirSync(addons, { recursive: true })
    fs.writeFileSync(marker, 'Nostalgia Server manages plugin files in this folder.\n')
  } else if (!fs.existsSync(marker)) {
    throw Error('Found an unmanaged addons folder. Move it out of the engine folder before starting the server.')
  }
  return addons
}

/** The folder AMX Mod X's plugins keep their data in, under the engine folder `root`. */
export const dataDir = (root: string, mod: Mod): string => path.join(root, mod, 'addons', 'amxmodx', 'data')
