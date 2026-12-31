// Quake III Arena's engine in a server's engine folder: ioquake3's dedicated server and the game code it runs (QVM
// files). It installs the build engine-pin.ts pins, from a release of our fork of ioquake3 (pinned-engine.ts). For
// development, NOSTALGIA_QUAKE3_ENGINE names a folder on this computer to install a build from instead.
import fs from 'node:fs'
import path from 'node:path'
import { pinnedEngine } from '../pinned-engine.ts'
import { QUAKE3_ENGINE_PIN, QUAKE3_ENGINE_RELEASES, quake3BackupFolder } from './engine-pin.ts'
import { pk3 } from '../idtech3/pk3.ts'

/** The release's file for each system. The macOS one runs on both of Apple's processors. */
export const builds: Readonly<Record<string, string>> = {
  'linux-x64': 'ioq3ded-linux-x64.tar.gz',
  'darwin-arm64': 'ioq3ded-macos.tar.gz',
  'darwin-x64': 'ioq3ded-macos.tar.gz',
  'win32-x64': 'ioq3ded-windows-x64.tar.gz'
}
export const build: string | undefined = builds[process.platform + '-' + process.arch]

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

/** The build engine-pin.ts pins, or the one NOSTALGIA_QUAKE3_ENGINE names. */
export const { engine, install, outdated } = pinnedEngine({
  name: 'ioquake3',
  game: 'Quake III Arena',
  pin: QUAKE3_ENGINE_PIN,
  builds,
  releases: QUAKE3_ENGINE_RELEASES,
  backupFolder: quake3BackupFolder,
  env: ENGINE_ENV,
  installed,
  copy: copyBuild
})
