// Folders that stand for Wolfenstein: Enemy Territory's in tests: its files, by their sizes alone, and its engine. Each
// goes when its test file is done.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after } from 'node:test'
import { ET_PACKS } from '../../../packages/protocol/src/etFiles.ts'
import { LIBRARY, modFolder, PACK, serverFile } from '../src/games/et/engine.ts'

const made: string[] = []
after(() => {
  for (const folder of made) fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** A new folder, which goes after the file's last test. */
export function temp(name: string): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-et-${name}-`))
  made.push(folder)
  return folder
}

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/**
 * A folder with the game's packs, as long as the real ones and empty. macOS and Linux keep no room for them, but Windows
 * may keep all of it (about 230 MB), so a test that changes nothing in it takes `gameFolder`.
 */
export function newGameFolder(): string {
  const folder = temp('game')
  for (const { name, size } of ET_PACKS) {
    const file = path.join(folder, 'etmain', name)
    write(file)
    fs.truncateSync(file, size)
  }
  return folder
}

let shared: string | undefined
/** The file's one folder with the game's packs. */
export const gameFolder = (): string => (shared ??= newGameFolder())

/** An engine folder with an engine in it that starts nothing. */
export function engineFolder(parent = temp('engine')): string {
  const root = path.join(parent, 'engine-v1')
  write(serverFile(root))
  for (const name of [LIBRARY, PACK]) write(path.join(modFolder(root), name), name)
  return root
}
