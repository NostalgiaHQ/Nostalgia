// The engine of a game that has one of its own, in a server's engine folder: the build Nostalgia Server pins, from a
// release of our fork, or from our backup of it. For development, a variable names a folder on this computer to install
// a build from instead. Counter-Strike's engine, which the GoldSrc games share, has its own way (main/runtime.ts).
import { execFile as execFileCallback } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { backupUrl, downloadFirst, pinnedCheck } from '../main/backup.ts'
import type { PinnedFile } from '../main/engine-pin.ts'
import { RELEASE_FILE, tar } from '../main/runtime.ts'
import type { GameEngine, Log } from './driver.ts'

const execFile = promisify(execFileCallback)

/** A release of a fork: its tag, and the size and SHA-256 of its files. */
export type PinnedRelease = { release: string; files: Readonly<Record<string, PinnedFile>> }

/** One whose engine our fork's CI built, from the fork's commit named here. */
export type ForkRelease = PinnedRelease & { commit: string }

/** One game's engine: where its builds are, and what each of them holds. */
export type EngineSource = {
  /** The engine's name and its game's, as a host reads them. */
  name: string
  game: string
  /** The build this version of Nostalgia Server installs. */
  pin: PinnedRelease
  /** The release's file for each system, by its platform and processor. */
  builds: Readonly<Record<string, string>>
  /** The address of the fork's releases. */
  releases: string
  /** A release's folder in the backup. */
  backupFolder(release: string): string
  /** The variable that names a folder with a build on this computer. */
  env: string
  /** The engine folder `root` has the engine. */
  installed(root: string): boolean
  /** Puts the build in the folder `from` into `root`. */
  copy(from: string, root: string): void
}

/** A game's engine as its driver has it, and the two steps that can take another pin than the version's own. */
export type PinnedEngine = {
  engine: GameEngine
  install(root: string, log: Log, signal?: AbortSignal, pin?: PinnedRelease): Promise<void>
  outdated(root: string, pin?: PinnedRelease): boolean
}

export function pinnedEngine(source: EngineSource): PinnedEngine {
  const { name, builds, env, installed, copy } = source
  const build = builds[process.platform + '-' + process.arch]

  /** Downloads the pinned build for this system into `temp`, checked, and returns the folder it unpacks to. */
  async function fetchBuild(temp: string, pin: PinnedRelease, log: Log, signal?: AbortSignal): Promise<string> {
    const file = build && pin.files[build]
    if (!build || !file) throw Error(`Nostalgia Server has no ${source.game} engine for this system.`)
    log(`Downloading and verifying ${name}…`)
    const urls = [`${source.releases}/${pin.release}/${build}`, backupUrl(source.backupFolder(pin.release), build)]
    const archive = path.join(temp, build)
    await fs.promises.writeFile(archive, await downloadFirst(build, urls, pinnedCheck(file), signal))
    const files = path.join(temp, 'files')
    await fs.promises.mkdir(files)
    await execFile(tar, ['-xf', archive, '-C', files], { signal, windowsHide: true })
    return files
  }

  /**
   * Puts the pinned build into `root`, or the one the variable names. What a server keeps in its engine folder stays.
   * The release's name is written last, so an install cut short is offered again.
   */
  async function install(root: string, log: Log, signal?: AbortSignal, pin = source.pin): Promise<void> {
    const from = process.env[env]
    if (from) {
      copy(from, root)
      log(`${name} and its game code installed.`, 'success')
      return
    }
    // The download unpacks beside the engine folder, so a failed one leaves that folder as it was.
    await fs.promises.mkdir(path.dirname(root), { recursive: true })
    const temp = await fs.promises.mkdtemp(root + '-install-')
    try {
      const files = await fetchBuild(temp, pin, log, signal)
      signal?.throwIfAborted()
      copy(files, root)
      await fs.promises.writeFile(path.join(root, RELEASE_FILE), pin.release + '\n')
      log(`${name} and its game code installed.`, 'success')
    } finally {
      await fs.promises.rm(temp, { recursive: true, force: true })
    }
  }

  /**
   * Whether the engine in `root` is another build than the pinned one. One installed from the folder the variable names
   * is the developer's own choice, and never outdated.
   */
  function outdated(root: string, pin = source.pin): boolean {
    if (!installed(root) || process.env[env]) return false
    try {
      return fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8').trim() !== pin.release
    } catch {
      return true
    }
  }

  const put: GameEngine['install'] = (root, log, signal) => install(root, log, signal)
  return { engine: { installed, outdated: root => outdated(root), install: put, update: put }, install, outdated }
}
