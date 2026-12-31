// Moves Nostalgia to another build of ET: Legacy, by hand (fork-engine.ts), from a release of our fork
// (github.com/NostalgiaHQ/Nostalgia-etlegacy). It writes src/games/et/engine-pin.ts and copies the release to the backup:
//   npm run pin:et-engine -- engine-2027-01-20               needs gh, signed in; Wrangler too, for the backup
//   npm run pin:et-engine -- engine-2027-01-20 --no-backup   writes the pin only; finish with: npm run backup
// A second release on the same day is engine-2027-01-20.2.
// The release's source code is the fork at that tag. Commit the new pin on a branch and test it before it is merged.
import { builds } from '../src/games/et/engine.ts'
import { etEngineRelease } from './backup.ts'
import { isEntry } from './entry.ts'
import { type Fork, pinFork } from './fork-engine.ts'

export const ET_FORK: Fork = {
  game: 'et',
  constant: 'ET_ENGINE_PIN',
  release: etEngineRelease,
  builds,
  web: 'etlegacy-web.tar.gz',
  command: 'pin:et-engine'
}

if (isEntry(import.meta.url)) await pinFork(ET_FORK)
