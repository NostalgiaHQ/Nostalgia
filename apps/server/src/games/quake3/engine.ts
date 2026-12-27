// Quake III Arena's engine in a server's engine folder: ioquake3's dedicated server and the game code it runs (QVM
// files). It installs the build engine-pin.ts pins, from a release of our fork of ioquake3. For development,
// NOSTALGIA_QUAKE3_ENGINE names a folder on this computer to install a build from instead.
import { execFile as execFileCallback } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { backupUrl, downloadFirst, pinnedCheck } from '../../main/backup.ts'
import { tar } from '../../main/runtime.ts'
import type { GameEngine, Log } from '../driver.ts'
import { QUAKE3_ENGINE_PIN, QUAKE3_ENGINE_RELEASES, type Quake3EnginePin, quake3BackupFolder } from './engine-pin.ts'
import { pk3 } from './pk3.ts'

const execFile = promisify(execFileCallback)

/**
 * The release's file for each system. The macOS one runs on both of Apple's processors. Windows has none: its server
 * has no console to type into.
 */
export const builds: Readonly<Record<string, string>> = {
  'linux-x64': 'ioq3ded-linux-x64.tar.gz',
  'darwin-arm64': 'ioq3ded-macos.tar.gz',
  'darwin-x64': 'ioq3ded-macos.tar.gz'
}
export const build: string | undefined = builds[process.platform + '-' + process.arch]

/** The file in an engine folder that names the release its engine came from. */
export const RELEASE_FILE = '.nostalgia-engine-release'

/** A folder that holds a build of ioquake3: `ioq3ded` and `baseq3/vm/*.qvm`. */
export const ENGINE_ENV = 'NOSTALGIA_QUAKE3_ENGINE'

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

const NO_BUILD = 'Nostalgia Server has no Quake III Arena engine for this system.'

/** The game code files in `folder`. */
const codeFiles = (folder: string): string[] =>
  fs.existsSync(folder) ? fs.readdirSync(folder).filter(name => name.endsWith('.qvm')) : []

/**
 * The pack of the engine's game code in a game's own folder. Its name comes after the game's own packs (pak0.pk3 and
 * on), so its code is read before theirs wherever the packs share a folder, as in a player's browser.
 */
export const CODE_PACK = 'zz-nostalgia.pk3'

/**
 * Packs the engine's game code into `folder`, a game's own folder that the server reads, and returns the pack. A
 * server whose code is in a pack can be pure: players' games then run this code and no other. A pack that already
 * holds the same code is left as it is.
 */
export function packCode(root: string, folder: string): string {
  const file = path.join(folder, CODE_PACK)
  const pack = pk3(
    codeFiles(path.join(root, CODE)).map(name => ({
      name: `${CODE}/${name}`,
      data: fs.readFileSync(path.join(root, CODE, name))
    }))
  )
  const current = fs.existsSync(file) ? fs.readFileSync(file) : undefined
  if (!current?.equals(pack)) {
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(file, pack)
  }
  return file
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

/** Downloads the pinned build for this system into `temp`, checked, and returns the folder it unpacks to. */
async function fetchBuild(temp: string, pin: Quake3EnginePin, log: Log, signal?: AbortSignal): Promise<string> {
  const file = build && pin.files[build]
  if (!build || !file) throw Error(NO_BUILD)
  log('Downloading and verifying ioquake3…')
  const urls = [`${QUAKE3_ENGINE_RELEASES}/${pin.release}/${build}`, backupUrl(quake3BackupFolder(pin.release), build)]
  const archive = path.join(temp, build)
  await fs.promises.writeFile(archive, await downloadFirst(build, urls, pinnedCheck(file), signal))
  const files = path.join(temp, 'files')
  await fs.promises.mkdir(files)
  await execFile(tar, ['-xf', archive, '-C', files], { signal, windowsHide: true })
  return files
}

/**
 * Puts the pinned build into `root`, or the one NOSTALGIA_QUAKE3_ENGINE names. What a server keeps in its engine folder
 * stays. The release's name is written last, so an install cut short is offered again.
 */
export async function install(root: string, log: Log, signal?: AbortSignal, pin = QUAKE3_ENGINE_PIN): Promise<void> {
  const from = process.env[ENGINE_ENV]
  if (from) {
    copyBuild(from, root)
    log('ioquake3 and its game code installed.', 'success')
    return
  }
  // The download unpacks beside the engine folder, so a failed one leaves that folder as it was.
  await fs.promises.mkdir(path.dirname(root), { recursive: true })
  const temp = await fs.promises.mkdtemp(root + '-install-')
  try {
    const files = await fetchBuild(temp, pin, log, signal)
    signal?.throwIfAborted()
    copyBuild(files, root)
    await fs.promises.writeFile(path.join(root, RELEASE_FILE), pin.release + '\n')
    log('ioquake3 and its game code installed.', 'success')
  } finally {
    await fs.promises.rm(temp, { recursive: true, force: true })
  }
}

/**
 * Whether the engine in `root` is another build than the pinned one. One installed from NOSTALGIA_QUAKE3_ENGINE is the
 * developer's own choice, and never outdated.
 */
export function outdated(root: string, pin = QUAKE3_ENGINE_PIN): boolean {
  if (!installed(root) || process.env[ENGINE_ENV]) return false
  try {
    return fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8').trim() !== pin.release
  } catch {
    return true
  }
}

export const engine: GameEngine = {
  installed,
  outdated: root => outdated(root),
  install: (root, log, signal) => install(root, log, signal),
  update: (root, log, signal) => install(root, log, signal)
}
