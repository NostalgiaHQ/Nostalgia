// The download of OpenArena's files into the game folder, pack by pack from our release of them (packs-pin.ts). A pack
// goes to its place as soon as it is checked, so a download that was stopped goes on where it ended.
import fs from 'node:fs'
import path from 'node:path'
import type { PinnedFile } from '../../main/engine-pin.ts'
import type { Progress } from '../../shared/types.ts'
import { fetchArchive } from '../archive.ts'
import type { Log } from '../driver.ts'
import { checkRoom, closeIncoming, openIncoming, place, writeProblem } from '../incoming.ts'
import { BASE_GAME, missingPacks } from './game-folder.ts'
import { OPENARENA_RELEASES, type PacksPin, PACKS_PIN } from './packs-pin.ts'

const INCOMING = 'openarena'

/** Tries this many times for each pack: there are over fifty of them, and one lost connection would end them all. */
const TRIES = 3

/** Downloads what `folder` lacks of the game. */
export async function downloadPacks(
  folder: string,
  log: Log,
  signal: AbortSignal,
  progress: (value: Progress | null) => void,
  pin: PacksPin = PACKS_PIN,
  releases = OPENARENA_RELEASES
): Promise<void> {
  if (!folder) throw Error('Choose a game folder first.')
  const names = missingPacks(folder, pin)
  const sizeOf = (name: string) => pin.files[name]?.size ?? 0
  const total = names.reduce((sum, name) => sum + sizeOf(name), 0)
  const temp = openIncoming(folder, INCOMING)
  let before = 0
  try {
    checkRoom(folder, total)
    log(`Downloading OpenArena into ${folder} (${Math.ceil(total / 1e6)} MB).`)
    for (const name of names) {
      const known = pin.files[name]
      if (!known) continue
      await fetchPack(`${releases}/${pin.release}/${name}`, name, known)
      place(folder, temp, [[name, path.join(BASE_GAME, name)]])
      before += known.size
    }
    if (missingPacks(folder, pin).length) throw Error('Some of the files are missing after the download.')
    log('OpenArena downloaded.', 'success')
  } catch (error) {
    if (signal.aborted) throw Error('The download was stopped.', { cause: error })
    throw writeProblem(folder, error)
  } finally {
    progress(null)
    closeIncoming(folder, INCOMING)
  }

  async function fetchPack(url: string, name: string, known: PinnedFile): Promise<void> {
    const file = path.join(temp, name)
    for (let attempt = 1; ; attempt++) {
      try {
        return await fetchArchive(url, { ...known, script: 0 }, file, {
          signal,
          progress: value => value && progress({ ...value, done: before + value.done, total })
        })
      } catch (error) {
        const { code } = error as NodeJS.ErrnoException
        if (signal.aborted || code === 'ENOSPC') throw error
        if (attempt === TRIES)
          throw Error(
            `Cannot download ${name} (${error instanceof Error ? error.message : String(error)}). Try again later.`,
            {
              cause: error
            }
          )
        await fs.promises.rm(file, { force: true })
      }
    }
  }
}
