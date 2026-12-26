// The full game's files on their way into the game folder, which every Quake III Arena server of a container shares: the
// main pack the host uploads in parts, and id Software's free 1.32 patch (installers.ts). Each file is checked against
// the one id released before it goes to its place, the main pack last, so running servers and the demo are never
// touched by a copy that is cut short or wrong.
import { createHash, type Hash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  type KnownPack,
  MAIN_PACK,
  MAIN_PACK_CHANGED,
  mainPackProblem,
  PATCH_PACKS
} from '../../../../../packages/protocol/src/quake3Files.ts'
import type { FullGame, UploadPart } from '../../shared/types.ts'
import type { FullGameHost, FullGameIntake, Log } from '../driver.ts'
import { LICENCE_FILE } from './demo.ts'
import { BASE_GAME, missingPacks } from './game-folder.ts'
import { closeIncoming, INCOMING, openIncoming, place, writeProblem } from './incoming.ts'
import { type Installer, MIRRORS, PATCH_INSTALLER, unpackInstaller } from './installers.ts'
import { packTag } from './pack-tags.ts'

/** The hidden folder of the uploaded main pack, checked or still coming in, and that of the patch. */
const MAIN = 'full'
const PATCH = 'patch'
/** A pack that isn't whole and checked. */
const PARTIAL = MAIN_PACK.name + '.part'

/** An upload no page goes on with is dropped after this long, in milliseconds. */
const FORGOTTEN = 10 * 60_000

type Upload = { id: string; file: fs.promises.FileHandle; hash: Hash; received: number; timer: NodeJS.Timeout }

/** The files id released, and where the patch comes from. Tests bring small ones. */
export type Released = {
  main: KnownPack
  patch: readonly KnownPack[]
  installer: Installer
  mirrors: readonly string[]
}

const RELEASED: Released = { main: MAIN_PACK, patch: PATCH_PACKS, installer: PATCH_INSTALLER, mirrors: MIRRORS }

const inBase = (name: string): string => path.join(BASE_GAME.full, name)

export function createIntake(host: FullGameHost, released: Released = RELEASED): FullGameIntake {
  const { folder, changed, progress } = host
  const { main, patch, installer, mirrors } = released
  /** The main pack, uploaded and checked, while the patch is still missing. */
  const waiting = path.join(folder, INCOMING, MAIN, MAIN_PACK.name)
  let upload: Upload | undefined
  /** The last upload that came in whole: the answer to its last part may not have reached the page. */
  let finished: string | undefined
  let patching: Promise<void> | undefined
  let abort: AbortController | undefined
  let closed = false
  /** Parts are taken one after another, also when a page sends one again before the first try has ended. */
  let last: Promise<unknown> = Promise.resolve()

  // What a container that was killed left behind. A main pack that was checked stays.
  try {
    if (fs.existsSync(waiting)) fs.rmSync(path.join(path.dirname(waiting), PARTIAL), { force: true })
    else fs.rmSync(path.join(folder, INCOMING), { recursive: true, force: true })
  } catch {
    // A folder that can't be written to has nothing of ours.
  }

  const patchMissing = (): boolean => missingPacks(folder).some(name => name !== MAIN_PACK.name)

  function view(): FullGame {
    const missing = missingPacks(folder)
    const step = !missing.length
      ? 'done'
      : fs.existsSync(waiting) || !missing.includes(MAIN_PACK.name)
        ? 'patch'
        : 'none'
    return { step, busy: !!patching }
  }

  /** Puts the checked main pack in its place, once the patch is there: with it the folder holds the full game. */
  function complete(): void {
    if (patchMissing() || !fs.existsSync(waiting)) return
    place(folder, path.dirname(waiting), [[MAIN_PACK.name, inBase(MAIN_PACK.name)]])
    closeIncoming(folder, MAIN)
  }

  async function drop(): Promise<void> {
    const dropped = upload
    if (!dropped) return
    upload = undefined
    clearTimeout(dropped.timer)
    await dropped.file.close()
    closeIncoming(folder, MAIN)
  }

  const forget = () => {
    last = last.then(drop).catch(() => {})
  }

  async function begin(id: string, size: number): Promise<Upload> {
    if (view().step !== 'none') throw Error(`${MAIN_PACK.name} is already here.`)
    const problem = mainPackProblem(size, main.size)
    if (problem) throw Error(`That isn’t the full game’s ${MAIN_PACK.name}. ${problem}`)
    // The host chose the file again, here or on another page: that one counts.
    await drop()
    const incoming = openIncoming(folder, MAIN)
    try {
      const { bavail, bsize } = await fs.promises.statfs(incoming)
      if (bavail * bsize < size) throw Object.assign(Error('No room.'), { code: 'ENOSPC' })
      const file = await fs.promises.open(path.join(incoming, PARTIAL), 'w')
      upload = { id, file, hash: createHash('sha256'), received: 0, timer: setTimeout(forget, FORGOTTEN).unref() }
      return upload
    } catch (error) {
      closeIncoming(folder, MAIN)
      throw writeProblem(folder, error)
    }
  }

  async function check({ file, hash, id }: Upload): Promise<void> {
    await file.sync()
    if (hash.digest('hex') !== main.sha256) {
      await drop()
      throw Error(`That isn’t the full game’s ${MAIN_PACK.name}. ${MAIN_PACK_CHANGED}`)
    }
    clearTimeout(upload?.timer)
    upload = undefined
    await file.close()
    fs.renameSync(path.join(path.dirname(waiting), PARTIAL), waiting)
    finished = id
    complete()
    changed()
  }

  async function take({ id, at, size, data }: UploadPart): Promise<{ received: number }> {
    if (closed) throw Error('Frag16 Server is stopping.')
    if (id === finished) return { received: main.size }
    const current = at === 0 && upload?.id !== id ? await begin(id, size) : upload
    if (current?.id !== id) throw Error('This upload was stopped, or another page started one. Choose the file again.')
    current.timer.refresh()
    // A part that came in before, whose answer was lost, or one from too far ahead: the page goes on from here.
    if (at !== current.received) return { received: current.received }
    if (at + data.length > main.size) throw Error('The file is larger than the page said.')
    try {
      await current.file.writeFile(data)
    } catch (error) {
      await drop()
      throw writeProblem(folder, error)
    }
    current.hash.update(data)
    current.received += data.length
    if (current.received === main.size) await check(current)
    return { received: at + data.length }
  }

  async function addPatch(log: Log, signal: AbortSignal): Promise<void> {
    const temp = openIncoming(folder, PATCH)
    try {
      log("Downloading id Software's free 1.32 patch for Quake III Arena (about 31 MB).")
      const packs = patch.map(({ name }) => inBase(name))
      await unpackInstaller(installer, [LICENCE_FILE, ...packs], temp, { signal, progress, mirrors })
      for (const { name, sha256 } of patch) {
        const file = path.join(temp, inBase(name))
        if ((await packTag(file, fs.statSync(file))) !== sha256) throw Error(`The patch's ${name} is another file.`)
      }
      place(folder, temp, [[LICENCE_FILE, inBase(LICENCE_FILE)], ...packs.map(name => [name, name] as const)])
      complete()
      if (missingPacks(folder).length) log('The 1.32 patch is in. The full game needs its main file next.', 'success')
      else log('Quake III Arena, the full game, is complete. Servers play it from their next start.', 'success')
    } finally {
      closeIncoming(folder, PATCH)
    }
  }

  return {
    view,
    part(part) {
      const taken = last.then(() => take(part))
      last = taken.catch(() => {})
      return taken
    },
    async cancel(id) {
      if (upload?.id === id) forget()
      await last
    },
    finish(log) {
      if (patching) return patching
      if (closed) return Promise.reject(Error('Frag16 Server is stopping.'))
      if (view().step !== 'patch') return Promise.reject(Error(`Add ${MAIN_PACK.name} first.`))
      abort = new AbortController()
      patching = addPatch(log, abort.signal).finally(() => {
        patching = undefined
        if (!closed) changed()
      })
      changed()
      return patching
    },
    async close() {
      closed = true
      abort?.abort()
      forget()
      await Promise.allSettled([last, patching])
    }
  }
}
