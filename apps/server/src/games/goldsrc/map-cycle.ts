// Where a game goes by itself as a match ends at its limits. It goes to the next map of its cycle, and it reads a cycle
// again only when the file's name changes. So each map has a file that holds only that map, and Nostalgia Server names
// the one the server is to go to next (match-run.ts).
import fs from 'node:fs'
import path from 'node:path'
import type { Mod } from './query.ts'

/** The map cycle that holds only `map`. */
export const cycleFile = (map: string): string => `nostalgia_next_${map}.txt`

/** Writes the cycles of these maps into the game's folder. */
export function writeCycles(root: string, mod: Mod, maps: readonly string[]): void {
  for (const map of maps) fs.writeFileSync(path.join(root, mod, cycleFile(map)), map + '\n')
}
