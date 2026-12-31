// id Software's own installers of what it gives away of Quake III Arena: the free demo and the 1.32 patch. Nostalgia hosts
// neither: each host's machine downloads them, from a public copy of id's download server, after the host accepts id's
// licence (licence.ts). An installer is a shell script with a .tar.gz behind it, and is checked by its size and SHA-256.
import { execFile as execFileCallback } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { tar } from '../../main/runtime.ts'
import { fetchArchive, type Fetching, type PinnedArchive } from '../archive.ts'
import { writeProblem } from '../incoming.ts'

const execFile = promisify(execFileCallback)

export type Installer = PinnedArchive & { file: string }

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

export type Download = Fetching & { mirrors?: readonly string[] }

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
