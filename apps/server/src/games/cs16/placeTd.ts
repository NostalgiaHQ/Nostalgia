// Puts Tower Defence's files (td.ts) in the engine folder: the tablet, made here from the host's own copy of the game, and the
// songs. Only a server that runs the mode has them: any other would send them to its players too.
import fs from 'node:fs'
import path from 'node:path'
import { tabletModel } from '../../../native/tablet/tablet.ts'
import { modeOf } from './modes.ts'
import type { Cs16Settings } from './settings.ts'
import { inBundle, songs, TABLET } from './td.ts'

/** The game's own model it is made from: the bomb in the hands. */
const HANDS = 'cstrike/models/v_c4.mdl'

/** Puts the mode's files in the engine folder for a server that runs it, and takes them out for one that doesn't. */
export function placeTd(
  root: string,
  settings: Pick<Cs16Settings, 'amxx' | 'folder'>,
  bundle: string | null,
  make: (hands: Uint8Array) => Uint8Array = hands => tabletModel(Buffer.from(hands))
): void {
  const game = path.join(root, 'cstrike')
  for (const file of [TABLET, ...songs]) fs.rmSync(path.join(game, file), { force: true })
  if (modeOf(settings) !== 'td') return
  const put = (file: string, data: Uint8Array) => {
    fs.mkdirSync(path.dirname(path.join(game, file)), { recursive: true })
    fs.writeFileSync(path.join(game, file), data)
  }
  if (bundle) for (const song of songs) put(song, fs.readFileSync(path.join(bundle, inBundle(song))))
  try {
    put(TABLET, make(fs.readFileSync(path.join(settings.folder, HANDS))))
  } catch {
    // Another edition's model of the bomb: the plugin then shows empty hands, and everything else works.
  }
}
