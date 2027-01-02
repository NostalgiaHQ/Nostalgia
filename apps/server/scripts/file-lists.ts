// The lists of the game files any match opens (packages/content/data), which the public host reads beside itself.
import fs from 'node:fs'
import path from 'node:path'

const DATA = path.resolve(import.meta.dirname, '../../../packages/content/data')

/** Copies every game's list into `dir`. They are found by name, so a new game's comes along by itself. */
export function copyFileLists(dir: string): void {
  for (const list of fs.readdirSync(DATA).filter(name => /^base-files.*\.txt$/.test(name)))
    fs.copyFileSync(path.join(DATA, list), path.join(dir, list))
}
