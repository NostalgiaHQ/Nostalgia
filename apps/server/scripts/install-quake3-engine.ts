// Installs the pinned build of ioquake3 into a folder and stamps it, for the Docker image. At start the image copies it
// into a Quake III Arena server's engine folder when the stamp there differs (src/web/seed.ts).
//   node scripts/install-quake3-engine.ts /opt/nostalgia-game-server/quake3-engine-v1
import fs from 'node:fs'
import path from 'node:path'
import { QUAKE3_ENGINE_PIN } from '../src/games/quake3/engine-pin.ts'
import { install, installed } from '../src/games/quake3/engine.ts'
import { STAMP } from '../src/web/seed.ts'
import { isEntry } from './entry.ts'
import { engineDigest } from './install-engine.ts'

export async function installStamped(root: string, pin = QUAKE3_ENGINE_PIN): Promise<void> {
  await install(path.resolve(root), message => console.log(message), undefined, pin)
  if (!installed(root)) throw Error(`No engine in ${root} after installing.`)
  fs.writeFileSync(path.join(root, STAMP), engineDigest(root) + '\n')
  console.log(`Stamped ${root}.`)
}

if (isEntry(import.meta.url)) {
  const root = process.argv[2]
  if (!root) throw Error('Usage: node scripts/install-quake3-engine.ts <folder>')
  await installStamped(root)
}
