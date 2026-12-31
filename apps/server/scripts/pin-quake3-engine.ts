// Moves Nostalgia to another build of ioquake3, by hand (fork-engine.ts), from a release of our fork
// (github.com/NostalgiaHQ/Nostalgia-ioquake3). It writes src/games/quake3/engine-pin.ts and copies the release to the
// backup:
//   npm run pin:quake3-engine -- engine-2027-01-20               needs gh, signed in; Wrangler too, for the backup
//   npm run pin:quake3-engine -- engine-2027-01-20 --no-backup   writes the pin only; finish with: npm run backup
// A second release on the same day is engine-2027-01-20.2.
// The release's source code is the fork at that tag. Commit the new pin on a branch and test it before it is merged.
import type { Quake3EnginePin } from '../src/games/quake3/engine-pin.ts'
import { builds } from '../src/games/quake3/engine.ts'
import { type Asset, quake3EngineRelease } from './backup.ts'
import { isEntry } from './entry.ts'
import { type Fork, pinFork, pinOf as forkPinOf, withForkPin } from './fork-engine.ts'

export { isReleaseTag } from './fork-engine.ts'

/** The browser client, which the play page's build takes from the same release. */
export const WEB_CLIENT = 'ioquake3-web.tar.gz'

const FORK: Fork = {
  game: 'quake3',
  constant: 'QUAKE3_ENGINE_PIN',
  release: quake3EngineRelease,
  builds,
  web: WEB_CLIENT,
  command: 'pin:quake3-engine'
}

export const pinOf = (release: string, commit: string, assets: readonly Asset[]): Quake3EnginePin =>
  forkPinOf(FORK, release, commit, assets)

export const withQuake3Pin = (source: string, pin: Quake3EnginePin): string => withForkPin(source, FORK.constant, pin)

if (isEntry(import.meta.url)) await pinFork(FORK)
