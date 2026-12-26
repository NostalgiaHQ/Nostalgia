// Quake III Arena's engine in a server's engine folder: ioquake3's dedicated server and the game code it runs (QVM
// files). This version of Frag16 Server pins no build of it to download: it installs one from a folder on this
// computer, named by FRAG16_QUAKE3_ENGINE, for development.
import fs from 'node:fs'
import path from 'node:path'
import type { GameEngine, Log } from '../driver.ts'

/** A folder that holds a build of ioquake3: `ioq3ded` and `baseq3/vm/*.qvm`. */
export const ENGINE_ENV = 'FRAG16_QUAKE3_ENGINE'

/** The server's program, in the engine folder. */
export const SERVER = process.platform === 'win32' ? 'ioq3ded.exe' : 'ioq3ded'
/** The folder of game code, in the engine folder and in a game's own. */
export const CODE = 'vm'
/** The server's own game code: what it can't start without. */
export const SERVER_CODE = 'qagame.qvm'

const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

export const serverFile = (root: string): string => path.join(root, SERVER)

export const installed = (root: string): boolean =>
  isFile(serverFile(root)) && isFile(path.join(root, CODE, SERVER_CODE))

const NO_BUILD = "This version of Frag16 Server has no Quake III Arena engine to download. It can't run these servers."

/** The game code files in `folder`. */
const codeFiles = (folder: string): string[] =>
  fs.existsSync(folder) ? fs.readdirSync(folder).filter(name => name.endsWith('.qvm')) : []

/** Copies the engine's game code into `target`, a game's own `vm` folder, where the server looks for it. */
export function placeCode(root: string, target: string): void {
  fs.mkdirSync(target, { recursive: true })
  for (const name of codeFiles(path.join(root, CODE)))
    fs.copyFileSync(path.join(root, CODE, name), path.join(target, name))
}

/** Puts the build in `from` into `root`: the server's program and its game code. */
export function copyBuild(from: string, root: string): void {
  const code = path.join(from, 'baseq3', CODE)
  if (!isFile(path.join(from, SERVER)) || !isFile(path.join(code, SERVER_CODE)))
    throw Error(`${from} has no ${SERVER} with baseq3/${CODE}/${SERVER_CODE}.`)
  fs.mkdirSync(path.join(root, CODE), { recursive: true })
  fs.copyFileSync(path.join(from, SERVER), serverFile(root))
  fs.chmodSync(serverFile(root), 0o755)
  for (const name of codeFiles(code)) fs.copyFileSync(path.join(code, name), path.join(root, CODE, name))
}

async function install(root: string, log: Log): Promise<void> {
  const from = process.env[ENGINE_ENV]
  if (!from) throw Error(NO_BUILD)
  copyBuild(from, root)
  log('ioquake3 and its game code installed.', 'success')
}

export const engine: GameEngine = {
  installed,
  // No build is pinned, so none is newer than the one installed.
  outdated: () => false,
  install,
  update: install
}
