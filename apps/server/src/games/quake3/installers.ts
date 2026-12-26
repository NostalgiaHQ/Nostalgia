// id Software's own installers of what it gives away of Quake III Arena: the free demo and the 1.32 patch. Nostalgia hosts
// neither: each host's machine downloads them, from a public copy of id's download server, after the host accepts id's
// licence (licence.ts). An installer is a shell script with a .tar.gz behind it, and is checked by its size and SHA-256.
import { execFile as execFileCallback } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import type { PinnedFile } from '../../main/engine-pin.ts'
import { tar } from '../../main/runtime.ts'
import type { Progress } from '../../shared/types.ts'
import { writeProblem } from './incoming.ts'

const execFile = promisify(execFileCallback)

export type Installer = PinnedFile & {
  file: string
  /** The script's bytes, which the archive comes after. */
  script: number
}

export const DEMO_INSTALLER: Installer = {
  file: 'linuxq3ademo-1.11-6.x86.gz.sh',
  size: 49_289_300,
  sha256: '64dee3f69b6e792d1da4fe0ac98fedc7eb1e37ea1027fb609a9fadd06150a4ec',
  script: 5468
}

export const PATCH_INSTALLER: Installer = {
  file: 'linuxq3apoint-1.32b-3.x86.run',
  size: 30_923_961,
  sha256: 'c36132c5556b35e01950f1e9c646235033a5130f87ad776ba2bc7becf4f4f186',
  script: 8251
}

/** Public copies of id's download server, in the order they are tried. */
export const MIRRORS: readonly string[] = ['https://ftp.gwdg.de/pub/misc/ftp.idsoftware.com/idstuff/quake3/linux']

export type Download = {
  signal: AbortSignal
  progress: (value: Progress | null) => void
  mirrors?: readonly string[]
}

/** How often a download's progress is told, in milliseconds. */
const TOLD_EVERY = 250

/** Saves the archive inside the installer at `url` as `archive`, or throws when the installer isn't the known one. */
async function fetchArchive(url: string, installer: Installer, archive: string, download: Download): Promise<void> {
  const { signal, progress } = download
  const response = await fetch(url, { signal })
  if (!response.ok || !response.body) throw Error(`HTTP ${response.status}`)
  const hash = createHash('sha256')
  const out = await fs.promises.open(archive, 'w')
  try {
    let done = 0
    let told = 0
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      hash.update(chunk)
      const script = Math.min(Math.max(installer.script - done, 0), chunk.length)
      if (script < chunk.length) await out.writeFile(chunk.subarray(script))
      done += chunk.length
      if (done > installer.size) break
      if (Date.now() - told >= TOLD_EVERY) {
        told = Date.now()
        progress({ stage: 'downloading', done, total: installer.size })
      }
    }
    if (done !== installer.size || hash.digest('hex') !== installer.sha256) throw Error('download verification failed')
  } finally {
    await out.close()
  }
}

/** Downloads an installer and unpacks `members` of it into the folder `target`, which it uses for the download too. */
export async function unpackInstaller(
  installer: Installer,
  members: readonly string[],
  target: string,
  download: Download
): Promise<void> {
  const { signal, progress, mirrors = MIRRORS } = download
  const archive = path.join(target, 'installer.tar.gz')
  const failures: string[] = []
  try {
    for (const mirror of mirrors) {
      try {
        await fetchArchive(`${mirror}/${installer.file}`, installer, archive, download)
        await execFile(tar, ['-xzf', archive, '-C', target, ...members], { signal, windowsHide: true })
        return
      } catch (error) {
        if (signal.aborted) throw Error('The download was stopped.', { cause: error })
        if ((error as NodeJS.ErrnoException).code === 'ENOSPC') throw writeProblem(target, error)
        failures.push(`${new URL(mirror).host}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    throw Error(`Cannot download ${installer.file} (${failures.join('; ')}). Try again later.`)
  } finally {
    progress(null)
    await fs.promises.rm(archive, { force: true })
  }
}
