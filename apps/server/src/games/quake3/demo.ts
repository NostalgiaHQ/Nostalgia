// The free demo of Quake III Arena, from id Software's own installer (installers.ts) into the game folder: its one pack,
// and the licence that has to accompany every copy of it.
import path from 'node:path'
import { DEMO_PACK } from '../../../../../packages/protocol/src/quake3Files.ts'
import type { Log } from '../driver.ts'
import type { Progress } from '../../shared/types.ts'
import { BASE_GAME, hasGameData } from './game-folder.ts'
import { closeIncoming, openIncoming, place } from '../incoming.ts'
import { DEMO_INSTALLER, type Installer, MIRRORS, unpackInstaller } from './installers.ts'

/** The licence's name in the installer's Help folder, and beside the pack. */
export const LICENCE_FILE = 'Q3A_EULA.txt'

const PACK = `${BASE_GAME.demo}/${DEMO_PACK.name}`
const INCOMING = 'demo'

/** Downloads the demo into `folder`. A download that fails or is stopped leaves nothing there. */
export async function downloadDemo(
  folder: string,
  log: Log,
  signal: AbortSignal,
  progress: (value: Progress | null) => void,
  installer: Installer = DEMO_INSTALLER,
  mirrors: readonly string[] = MIRRORS
): Promise<void> {
  if (!folder) throw Error('Choose a game folder first.')
  const temp = openIncoming(folder, INCOMING)
  try {
    log(`Downloading Quake III Arena's free demo into ${folder} (about 47 MB).`)
    await unpackInstaller(installer, [PACK, `Help/${LICENCE_FILE}`], temp, { signal, progress, mirrors })
    // The pack comes last: it is what makes the folder hold the demo.
    place(folder, temp, [
      [`Help/${LICENCE_FILE}`, path.join(BASE_GAME.demo, LICENCE_FILE)],
      [PACK, PACK]
    ])
    if (!hasGameData(folder)) throw Error('The demo is missing from its installer.')
    log("Quake III Arena's free demo downloaded.", 'success')
  } finally {
    closeIncoming(folder, INCOMING)
  }
}
