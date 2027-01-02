// Enemy Territory's engine in a server's engine folder: ET: Legacy's dedicated server, the library with its game code, and
// the pack players' games need to match it, with Nostalgia's own maps beside that (own-maps.ts). It installs the build
// engine-pin.ts pins, from a release of our fork of ET: Legacy (pinned-engine.ts). For development, NOSTALGIA_ET_ENGINE
// names a folder on this computer to install a build from instead.
import fs from 'node:fs'
import path from 'node:path'
import type { GameEngine, Log } from '../driver.ts'
import { pinnedEngine } from '../pinned-engine.ts'
import { ET_ENGINE_PIN, ET_ENGINE_RELEASES, etBackupFolder } from './engine-pin.ts'
import { installMaps, mapsInstalled, OWN_MAPS } from './own-maps.ts'

/** The release's file for each system. The macOS one runs on both of Apple's processors. */
export const builds: Readonly<Record<string, string>> = {
  'linux-x64': 'etlded-linux-x64.tar.gz',
  'darwin-arm64': 'etlded-macos.tar.gz',
  'darwin-x64': 'etlded-macos.tar.gz',
  'win32-x64': 'etlded-windows-x64.tar.gz'
}
export const build: string | undefined = builds[process.platform + '-' + process.arch]

/** A folder that holds a build of ET: Legacy: `etlded`, and `legacy` with its library and its pack. */
export const ENGINE_ENV = 'NOSTALGIA_ET_ENGINE'

/** The server's program, in the engine folder. */
export const SERVER = process.platform === 'win32' ? 'etlded.exe' : 'etlded'
/** The server's own game code, by the name the program looks for on each system. */
const LIBRARIES: Readonly<Partial<Record<NodeJS.Platform, string>>> = {
  linux: 'qagame.mp.x86_64.so',
  darwin: 'qagame_mac',
  win32: 'qagame_mp_x64.dll'
}
export const LIBRARY = LIBRARIES[process.platform] ?? 'qagame'

/** The folder in the engine folder that the server writes to (its `fs_homepath`). */
export const HOME = 'home'
/** ET: Legacy's own folder (its `fs_game`), in a build and in the server's `HOME`. */
export const MOD = 'legacy'
/** Where the server finds its library, its pack and its settings files, and keeps what it saves. */
export const modFolder = (root: string): string => path.join(root, HOME, MOD)

/**
 * The engine's pack in the server's folder. A build names it after its version. Here the name is always the same, so the
 * next build's takes its place: the server reads every pack in the folder, and players would get each one.
 */
export const PACK = 'legacy_nostalgia.pk3'
const BUILT_PACK = /^legacy_.+\.pk3$/

/** The licences the build comes with, which stay beside it. */
const LICENCES = ['COPYING.txt', 'THIRD-PARTY.txt']

const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

export const serverFile = (root: string): string => path.join(root, SERVER)

export const installed = (root: string): boolean =>
  isFile(serverFile(root)) && [LIBRARY, PACK].every(name => isFile(path.join(modFolder(root), name)))

/**
 * Copies `from` over `to` by way of a new file. Written into the old one, a program or a library would break a server
 * that runs it, and macOS would refuse to start it, as it remembers the old one's signature.
 */
function replace(from: string, to: string): void {
  const arriving = to + '.new'
  fs.copyFileSync(from, arriving)
  fs.renameSync(arriving, to)
}

/** Puts the build in `from` into `root`: the server's program, its library and its pack. What the server saved stays. */
export function copyBuild(from: string, root: string): void {
  const built = path.join(from, MOD)
  const packs = fs.existsSync(built) ? fs.readdirSync(built).filter(name => BUILT_PACK.test(name)) : []
  const [pack] = packs
  if (!isFile(path.join(from, SERVER)) || !isFile(path.join(built, LIBRARY)) || !pack || packs.length > 1)
    throw Error(`${from} has no ${SERVER} with ${MOD}/${LIBRARY} and one ${MOD}/legacy_<version>.pk3.`)
  fs.mkdirSync(modFolder(root), { recursive: true })
  replace(path.join(built, pack), path.join(modFolder(root), PACK))
  replace(path.join(built, LIBRARY), path.join(modFolder(root), LIBRARY))
  for (const { file } of OWN_MAPS)
    if (isFile(path.join(built, file))) replace(path.join(built, file), path.join(modFolder(root), file))
  for (const name of LICENCES) if (isFile(path.join(from, name))) replace(path.join(from, name), path.join(root, name))
  replace(path.join(from, SERVER), serverFile(root))
  fs.chmodSync(serverFile(root), 0o755)
}

/** The build engine-pin.ts pins, or the one NOSTALGIA_ET_ENGINE names. */
const legacy = pinnedEngine({
  name: 'ET: Legacy',
  game: 'Enemy Territory',
  pin: ET_ENGINE_PIN,
  builds,
  releases: ET_ENGINE_RELEASES,
  backupFolder: etBackupFolder,
  env: ENGINE_ENV,
  installed,
  copy: copyBuild
})

/**
 * Puts Nostalgia's maps and the engine into `root`. The engine goes last: only with it is anything installed, so an
 * install cut short is offered again. A developer's own build comes as it is, with the maps its folder has.
 */
export async function install(
  root: string,
  log: Log,
  signal?: AbortSignal,
  pin = ET_ENGINE_PIN,
  maps = OWN_MAPS
): Promise<void> {
  if (!process.env[ENGINE_ENV]) await installMaps(root, modFolder(root), log, signal, maps)
  await legacy.install(root, log, signal, pin)
}

/** The engine in `root` is another build than the pinned one, or lacks one of Nostalgia's maps. */
export const outdated = (root: string, pin = ET_ENGINE_PIN, maps = OWN_MAPS): boolean =>
  legacy.outdated(root, pin) ||
  (installed(root) && !process.env[ENGINE_ENV] && !mapsInstalled(root, modFolder(root), maps))

const put: GameEngine['install'] = (root, log, signal) => install(root, log, signal)
export const engine: GameEngine = { installed, outdated: root => outdated(root), install: put, update: put }
