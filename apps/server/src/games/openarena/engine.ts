// OpenArena's engine in a server's engine folder: the ioquake3 server that Quake III Arena's servers run (its build is
// quake3/engine-pin.ts's), and OpenArena's own game code in a pack (packs-pin.ts), where that server reads it. For
// development, NOSTALGIA_OPENARENA_CODE names a pack on this computer to install in its place.
import fs from 'node:fs'
import path from 'node:path'
import { downloadFirst, pinnedCheck } from '../../main/backup.ts'
import type { GameEngine, Log } from '../driver.ts'
import { pinnedEngine } from '../pinned-engine.ts'
import { QUAKE3_ENGINE_PIN, QUAKE3_ENGINE_RELEASES, quake3BackupFolder } from '../quake3/engine-pin.ts'
import { builds, ENGINE_ENV, SERVER, serverFile } from '../quake3/engine.ts'
import { BASE_GAME } from './game-folder.ts'
import { CODE_PIN, OPENARENA_RELEASES } from './packs-pin.ts'

export { serverFile }

/** A pack of game code to install in place of the pinned one. */
export const CODE_ENV = 'NOSTALGIA_OPENARENA_CODE'
/** The folder in the engine folder that the server writes to, and reads its game code from. */
export const HOME = 'home'
/** The server's own game folder, in its engine folder. */
export const ownFolder = (root: string): string => path.join(root, HOME, BASE_GAME)
export const codeFile = (root: string): string => path.join(ownFolder(root), CODE_PIN.file)
/** A file beside the engine that names the release its game code is from. */
const CODE_RELEASE = '.openarena-code'

const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

export const installed = (root: string): boolean => isFile(serverFile(root)) && isFile(codeFile(root))

/** Puts the server's program from a build of ioquake3 into `root`. The build's own game code is Quake's, and stays out. */
export function copyServer(from: string, root: string): void {
  const program = path.join(from, SERVER)
  if (!isFile(program)) throw Error(`${from} has no ${SERVER}.`)
  fs.mkdirSync(root, { recursive: true })
  fs.copyFileSync(program, serverFile(root))
  fs.chmodSync(serverFile(root), 0o755)
}

async function installCode(root: string, log: Log, signal?: AbortSignal): Promise<void> {
  const from = process.env[CODE_ENV]
  log("Downloading and verifying OpenArena's game code…")
  const pack = from
    ? await fs.promises.readFile(from)
    : await downloadFirst(
        CODE_PIN.file,
        [`${OPENARENA_RELEASES}/${CODE_PIN.release}/${CODE_PIN.file}`],
        pinnedCheck(CODE_PIN),
        signal
      )
  await fs.promises.mkdir(ownFolder(root), { recursive: true })
  await fs.promises.writeFile(codeFile(root), pack)
  await fs.promises.writeFile(path.join(root, CODE_RELEASE), CODE_PIN.release + '\n')
}

const server = pinnedEngine({
  name: 'ioquake3',
  game: 'OpenArena',
  pin: QUAKE3_ENGINE_PIN,
  builds,
  releases: QUAKE3_ENGINE_RELEASES,
  backupFolder: quake3BackupFolder,
  env: ENGINE_ENV,
  installed,
  copy: copyServer
})

/** The game code in `root` is another release's than the pinned one. One this computer brought is never outdated. */
function codeOutdated(root: string): boolean {
  if (!installed(root) || process.env[CODE_ENV]) return false
  try {
    return fs.readFileSync(path.join(root, CODE_RELEASE), 'utf8').trim() !== CODE_PIN.release
  } catch {
    return true
  }
}

/** The server's program goes last: only with it is the engine installed, so an install cut short is offered again. */
const install: GameEngine['install'] = async (root, log, signal) => {
  await installCode(root, log, signal)
  await server.engine.install(root, log, signal)
}

export const engine: GameEngine = {
  installed,
  outdated: root => server.engine.outdated(root) || codeOutdated(root),
  install,
  update: install
}
