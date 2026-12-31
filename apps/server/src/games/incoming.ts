// Where files on their way into the game folder wait until they are checked: a hidden folder inside it, so that moving
// them to their place is a rename on one disk, and no server ever reads a part of one.
import fs from 'node:fs'
import path from 'node:path'

export const INCOMING = '.nostalgia-incoming'

/** What a host is told when the game folder can't be written to, as one mounted read only. Other errors are kept. */
export function writeProblem(folder: string, error: unknown): Error {
  const code = (error as NodeJS.ErrnoException | null)?.code
  if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM')
    return Error(`Nostalgia Server can't write to ${folder}. Mount it so that it can, or put the files there yourself.`)
  if (code === 'ENOSPC') return Error(`The disk that holds ${folder} is full.`)
  return error instanceof Error ? error : Error(String(error))
}

/** Throws unless the disk of `folder`, which exists, has room for `size` more bytes. */
export function checkRoom(folder: string, size: number): void {
  const { bavail, bsize } = fs.statfsSync(folder)
  if (bavail * bsize < size) throw Object.assign(Error('No room.'), { code: 'ENOSPC' })
}

/** A new folder for one arrival, named after what arrives. What an earlier one left there is cleared away. */
export function openIncoming(folder: string, name: string): string {
  const incoming = path.join(folder, INCOMING, name)
  try {
    fs.rmSync(incoming, { recursive: true, force: true })
    fs.mkdirSync(incoming, { recursive: true })
  } catch (error) {
    throw writeProblem(folder, error)
  }
  return incoming
}

/** Clears an arrival away, and the hidden folder with the last of them. */
export function closeIncoming(folder: string, name: string): void {
  fs.rmSync(path.join(folder, INCOMING, name), { recursive: true, force: true })
  try {
    fs.rmdirSync(path.join(folder, INCOMING))
  } catch {
    // Another arrival is still there, or there was none.
  }
}

/** Moves checked files from `from` to their places in the game folder, in the order given. */
export function place(folder: string, from: string, files: readonly (readonly [name: string, to: string])[]): void {
  try {
    for (const [name, to] of files) {
      const target = path.join(folder, to)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.renameSync(path.join(from, name), target)
    }
  } catch (error) {
    throw writeProblem(folder, error)
  }
}
