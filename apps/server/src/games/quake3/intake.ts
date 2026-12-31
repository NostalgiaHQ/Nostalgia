// The full game's files on their way into the game folder, which every Quake III Arena server of a container shares: the
// main pack the host uploads in parts or brings from Steam, and id Software's free 1.32 patch (installers.ts). Each file
// is checked against the one id released before it goes to its place, the main pack last, so running servers and the demo
// are never touched by a copy that is cut short or wrong.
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
import { createSteamDownload } from '../../main/steam-download.ts'
import type { FullGameHost, FullGameIntake, Log } from '../driver.ts'
import { packTag } from '../idtech3/pack-tags.ts'
import { checkRoom, closeIncoming, INCOMING, openIncoming, place, writeProblem } from '../incoming.ts'
import { LICENCE_FILE } from './demo.ts'
import { BASE_GAME, missingPacks } from './game-folder.ts'
import { type Installer, MIRRORS, PATCH_INSTALLER, unpackInstaller } from './installers.ts'

/** The hidden folder of the main pack, checked or still being uploaded, that of the patch, and that of Steam's files. */
const MAIN = 'full'
const PATCH = 'patch'
const STEAM = 'steam'
/** Quake III Arena on Steam. */
const STEAM_APP = 2200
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

// With a forward slash on every system: it also names files in id's archives and in what Steam's tool lists.
const inBase = (name: string): string => `${BASE_GAME.full}/${name}`

export function createIntake(host: FullGameHost, released: Released = RELEASED): FullGameIntake {
  const { folder, changed, progress, steamTool } = host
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
    if (fs.existsSync(waiting)) {
      fs.rmSync(path.join(path.dirname(waiting), PARTIAL), { force: true })
      closeIncoming(folder, STEAM)
    } else fs.rmSync(path.join(folder, INCOMING), { recursive: true, force: true })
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
    return { step, busy: !!patching, ...(steam ? { steam: steam.view() } : {}) }
  }

  /** Puts the checked main pack in its place, once the patch is there: with it the folder holds the full game. */
  function complete(): void {
    if (patchMissing() || !fs.existsSync(waiting)) return
    place(folder, path.dirname(waiting), [[MAIN_PACK.name, inBase(MAIN_PACK.name)]])
    closeIncoming(folder, MAIN)
  }

  /** Takes in what came from Steam: the main pack, and the patch's where Steam's are the ones id released. */
  async function fromSteam(from: string, files: ReadonlyMap<string, string>, log: Log): Promise<void> {
    const right = async ({ name, size, sha256 }: KnownPack): Promise<string | undefined> => {
      const file = files.get(inBase(name))
      const stat = file && fs.statSync(path.join(from, file))
      return stat && stat.size === size && (await packTag(path.join(from, file), stat)) === sha256 ? file : undefined
    }
    const pack = await right(main)
    if (!pack)
      throw Error(`Steam’s ${MAIN_PACK.name} isn’t the one id Software released. Upload your own copy instead.`)
    const packs = await Promise.all(patch.map(async known => [await right(known), inBase(known.name)] as const))
    if (closed) throw Error('Nostalgia Server is stopping.')
    await drop()
    // All of them or none: the patch brings all eight.
    if (patchMissing() && packs.every(([file]) => file))
      place(
        folder,
        from,
        packs.map(([file, to]) => [file!, to])
      )
    if (view().step === 'none') place(folder, from, [[pack, path.relative(folder, waiting)]])
    complete()
    if (missingPacks(folder).length) log(`${MAIN_PACK.name} came from Steam. The full game needs the free patch next.`)
    else log('Quake III Arena, the full game, is complete. Servers play it from their next start.', 'success')
  }

  const packs = [main, ...patch]
  const steam =
    steamTool &&
    createSteamDownload({
      command: steamTool,
      wanted: {
        app: STEAM_APP,
        name: 'Quake III Arena',
        files: packs.map(({ name, size }) => ({ name: inBase(name), size }))
      },
      ready() {
        if (closed) throw Error('Nostalgia Server is stopping.')
        if (view().step !== 'none') throw Error(`${MAIN_PACK.name} is already here.`)
      },
      open() {
        const incoming = openIncoming(folder, STEAM)
        try {
          checkRoom(
            incoming,
            packs.reduce((sum, { size }) => sum + size, 0)
          )
        } catch (error) {
          throw writeProblem(folder, error)
        }
        return incoming
      },
      close: () => closeIncoming(folder, STEAM),
      // After any part of an upload that is being taken now.
      take(from, files, log) {
        const taken = last.then(() => fromSteam(from, files, log))
        last = taken.catch(() => {})
        return taken
      },
      changed: () => {
        if (!closed) changed()
      },
      progress
    })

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
    if (steam?.busy()) throw Error('The game is on its way from Steam. Stop that first.')
    const problem = mainPackProblem(size, main.size)
    if (problem) throw Error(`That isn’t the full game’s ${MAIN_PACK.name}. ${problem}`)
    // The host chose the file again, here or on another page: that one counts.
    await drop()
    const incoming = openIncoming(folder, MAIN)
    try {
      checkRoom(incoming, size)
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
    if (closed) throw Error('Nostalgia Server is stopping.')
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
    ...(steam ? { steam } : {}),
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
      if (closed) return Promise.reject(Error('Nostalgia Server is stopping.'))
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
      await Promise.allSettled([last, patching, steam?.stop()])
    }
  }
}
