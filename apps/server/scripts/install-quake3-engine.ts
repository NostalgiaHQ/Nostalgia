// Installs the pinned build of ioquake3 into a folder and stamps it, for the Docker image (stamped-engine.ts):
//   node scripts/install-quake3-engine.ts /opt/nostalgia-game-server/quake3-engine-v1
import { QUAKE3_ENGINE_PIN } from '../src/games/quake3/engine-pin.ts'
import * as quake3 from '../src/games/quake3/engine.ts'
import { isEntry } from './entry.ts'
import * as stamped from './stamped-engine.ts'

export const installStamped = (root: string, pin = QUAKE3_ENGINE_PIN): Promise<void> =>
  stamped.installStamped(root, quake3, pin)

if (isEntry(import.meta.url)) await installStamped(stamped.askedRoot('install-quake3-engine.ts'))
