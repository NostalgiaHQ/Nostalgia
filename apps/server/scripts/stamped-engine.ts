// Installs the pinned build of a game's own engine into a folder and stamps it, for the Docker image: what
// install-quake3-engine.ts and install-et-engine.ts share. At start the image copies the engine into the engine folder of
// a server of that game when the stamp there differs (src/web/seed.ts).
import fs from 'node:fs'
import path from 'node:path'
import type { PinnedEngine, PinnedRelease } from '../src/games/pinned-engine.ts'
import { STAMP } from '../src/web/seed.ts'
import { engineDigest } from './install-engine.ts'

/** The two parts of a game's engine module (src/games/<game>/engine.ts) an install needs. */
export type Installable = Pick<PinnedEngine, 'install'> & { installed(root: string): boolean }

export async function installStamped(root: string, { install, installed }: Installable, pin: PinnedRelease) {
  await install(path.resolve(root), message => console.log(message), undefined, pin)
  if (!installed(root)) throw Error(`No engine in ${root} after installing.`)
  fs.writeFileSync(path.join(root, STAMP), engineDigest(root) + '\n')
  console.log(`Stamped ${root}.`)
}

/** The folder a script is told to install into. `script` is its name, for the one who gave none. */
export function askedRoot(script: string): string {
  const root = process.argv[2]
  if (!root) throw Error(`Usage: node scripts/${script} <folder>`)
  return root
}
