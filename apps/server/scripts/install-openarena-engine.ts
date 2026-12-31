// Installs OpenArena's engine into a folder and stamps it, for the Docker image: the pinned build of ioquake3's server, and
// OpenArena's game code. At start the image copies it into an OpenArena server's engine folder when the stamp there differs
// (src/web/seed.ts).
//   node scripts/install-openarena-engine.ts /opt/nostalgia-game-server/openarena-engine-v1
import fs from 'node:fs'
import path from 'node:path'
import { engine } from '../src/games/openarena/engine.ts'
import { STAMP } from '../src/web/seed.ts'
import { isEntry } from './entry.ts'
import { engineDigest } from './install-engine.ts'

if (isEntry(import.meta.url)) {
  const root = process.argv[2]
  if (!root) throw Error('Usage: node scripts/install-openarena-engine.ts <folder>')
  await engine.install(path.resolve(root), message => console.log(message))
  if (!engine.installed(root)) throw Error(`No engine in ${root} after installing.`)
  fs.writeFileSync(path.join(root, STAMP), engineDigest(root) + '\n')
  console.log(`Stamped ${root}.`)
}
