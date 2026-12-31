// Installs the pinned build of ET: Legacy into a folder and stamps it, for the Docker image (stamped-engine.ts):
//   node scripts/install-et-engine.ts /opt/nostalgia-game-server/et-engine-v1
import { ET_ENGINE_PIN } from '../src/games/et/engine-pin.ts'
import * as et from '../src/games/et/engine.ts'
import { isEntry } from './entry.ts'
import * as stamped from './stamped-engine.ts'

export const installStamped = (root: string, pin = ET_ENGINE_PIN): Promise<void> =>
  stamped.installStamped(root, et, pin)

if (isEntry(import.meta.url)) await installStamped(stamped.askedRoot('install-et-engine.ts'))
