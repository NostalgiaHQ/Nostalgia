// Wolfenstein: Enemy Territory's own files, from Splash Damage's download server into the game folder: its packs, and the
// agreement that has to accompany every copy of them. Nostalgia hosts none of them: each host's machine downloads them,
// after the host accepts that agreement (licence.ts). They come in a zip with an installer for Linux in it: a shell
// script, which is never run, with a .tar.gz right behind it.
import { execFile as execFileCallback } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { ET_LICENCE_FILE, ET_PACKS, type KnownFile } from '../../../../../packages/protocol/src/etFiles.ts'
import type { PinnedFile } from '../../main/engine-pin.ts'
import { tar } from '../../main/runtime.ts'
import type { Progress } from '../../shared/types.ts'
import { fetchArchive, type Fetching } from '../archive.ts'
import type { Log } from '../driver.ts'
import { fileSha256 } from '../idtech3/pack-tags.ts'
import { checkRoom, closeIncoming, openIncoming, place, writeProblem } from '../incoming.ts'
import { BASE_GAME } from './game-folder.ts'
import { openEntry } from './zip-entry.ts'

const execFile = promisify(execFileCallback)

/** Where the game's files come from, and what they are. */
export type GameArchive = {
  url: string
  /** The zip itself. */
  zip: PinnedFile
  /** The bytes of the script in the installer, before its archive. */
  script: number
  licence: KnownFile
  /** In the order they go into the game folder. */
  packs: readonly KnownFile[]
}

export const ET_ARCHIVE: GameArchive = {
  url: 'https://cdn.splashdamage.com/downloads/games/wet/et260b.x86_full.zip',
  zip: { size: 275_647_724, sha256: '2a8fef8e8558efffcad658bb9a8b12df8740418b3514142350eba3b7641eb3e0' },
  script: 9455,
  licence: ET_LICENCE_FILE,
  packs: ET_PACKS
}

/** The installer's name in the zip ends so. A note to read is beside it. */
const INSTALLER = '.run'
const INCOMING = 'game'

const megabytes = (bytes: number): number => Math.ceil(bytes / 1_000_000)

/** `source` without the `count` bytes it starts with. */
async function* after(source: AsyncIterable<Buffer>, count: number): AsyncGenerator<Buffer> {
  let left = count
  for await (const chunk of source) {
    if (left < chunk.length) yield chunk.subarray(left)
    left = Math.max(left - chunk.length, 0)
  }
}

/** Unpacks `members` of the .tar.gz that `source` has after its first `script` bytes into the folder `target`. */
async function untar(
  source: Readable,
  script: number,
  members: readonly string[],
  target: string,
  signal: AbortSignal
): Promise<void> {
  const unpacking = execFile(tar, ['-xzf', '-', '-C', target, ...members], { signal, windowsHide: true })
  const [, unpacked] = await Promise.allSettled([
    pipeline(source, chunks => after(chunks, script), unpacking.child.stdin!),
    unpacking
  ])
  // How tar ended says all there is to say. It fails when the archive comes to it cut short, and it may stop reading
  // once it has what it was asked for, which only looks like a failure from this side.
  if (unpacked.status === 'rejected') throw unpacked.reason
}

/** Throws unless `file` is the one that is `known`. */
async function check(file: string, known: KnownFile): Promise<void> {
  const size = fs.statSync(file, { throwIfNoEntry: false })?.size
  if (size !== known.size || (await fileSha256(file)) !== known.sha256) throw Error(`its ${known.name} is another file`)
}

/** Throws unless the disk of `folder` has room for `size` more bytes. */
function needRoom(folder: string, size: number): void {
  try {
    checkRoom(folder, size)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOSPC') throw error
    throw Error(`Enemy Territory's download needs ${megabytes(size)} MB free on the disk that holds ${folder}.`, {
      cause: error
    })
  }
}

/** One of the game's files: its name in the installer's archive, and its place in the game folder. */
type Wanted = { known: KnownFile; from: string; to: string }

/** The agreement first, so that no pack is ever in the game folder without it. The archive's names start with "./". */
const wantedOf = ({ licence, packs }: GameArchive): Wanted[] => [
  { known: licence, from: `./Docs/${licence.name}`, to: `${BASE_GAME}/${licence.name}` },
  ...packs.map(known => ({ known, from: `./${BASE_GAME}/${known.name}`, to: `${BASE_GAME}/${known.name}` }))
]

/** Downloads the zip into `temp`, unpacks the files that are wanted beside it, and checks each. */
async function fetchFiles({ url, zip, script }: GameArchive, wanted: Wanted[], temp: string, fetching: Fetching) {
  const archive = path.join(temp, 'game.zip')
  await fetchArchive(url, { ...zip, script: 0 }, archive, fetching)
  const installer = await openEntry(archive, name => name.endsWith(INSTALLER))
  const names = wanted.map(({ from }) => from)
  await untar(installer, script, names, temp, fetching.signal)
  for (const { known, from } of wanted) await check(path.join(temp, from), known)
  fetching.signal.throwIfAborted()
}

/** What a host is told of a download that failed. */
function failure(error: unknown, url: string, folder: string, signal: AbortSignal): Error {
  if (signal.aborted) return Error('The download was stopped.', { cause: error })
  if ((error as NodeJS.ErrnoException).code === 'ENOSPC') return writeProblem(folder, error)
  const why = error instanceof Error ? error.message : String(error)
  return Error(
    `Cannot download Enemy Territory from ${new URL(url).host} (${why}). ` +
      `Try again later, or put the game's ${BASE_GAME} folder in ${folder} yourself.`,
    { cause: error }
  )
}

/** Downloads the game into `folder`. A download that fails or is stopped leaves nothing there. */
export async function downloadGame(
  folder: string,
  log: Log,
  signal: AbortSignal,
  progress: (value: Progress | null) => void,
  archive: GameArchive = ET_ARCHIVE
): Promise<void> {
  if (!folder) throw Error('Choose a game folder first.')
  const { url, zip } = archive
  const wanted = wantedOf(archive)
  const temp = openIncoming(folder, INCOMING)
  try {
    // The zip and what comes out of it are there together for a while.
    const room = wanted.reduce((total, { known }) => total + known.size, zip.size)
    needRoom(folder, room)
    log(`Downloading Enemy Territory into ${folder} (about ${megabytes(zip.size)} MB).`)
    await fetchFiles(archive, wanted, temp, { signal, progress }).catch(error => {
      throw failure(error, url, folder, signal)
    })
    const places = wanted.map(({ from, to }) => [from, to] as const)
    place(folder, temp, places)
    log('Enemy Territory downloaded.', 'success')
  } finally {
    progress(null)
    closeIncoming(folder, INCOMING)
  }
}
