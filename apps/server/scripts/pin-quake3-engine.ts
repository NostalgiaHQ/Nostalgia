// Moves Nostalgia to another build of ioquake3, by hand. Our fork (github.com/NostalgiaHQ/Nostalgia-ioquake3) builds the
// server for each system and the browser client in its CI, and a tag there that starts with engine- publishes them as a
// release. This reads that release, writes src/games/quake3/engine-pin.ts with each file's size and SHA-256, and copies
// the release to the backup:
//   npm run pin:quake3-engine -- engine-2027-01-20               needs gh, signed in; Wrangler too, for the backup
//   npm run pin:quake3-engine -- engine-2027-01-20 --no-backup   writes the pin only; finish with: npm run backup
// A second release on the same day is engine-2027-01-20.2.
// The release's source code is the fork at that tag. Commit the new pin on a branch and test it before it is merged.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { QUAKE3_ENGINE_REPOSITORY, type Quake3EnginePin } from '../src/games/quake3/engine-pin.ts'
import { builds } from '../src/games/quake3/engine.ts'
import { type Asset, backUpPinned, parseAssets, quake3EngineRelease } from './backup.ts'
import { isEntry } from './entry.ts'

const PIN_FILE = path.join(import.meta.dirname, '../src/games/quake3/engine-pin.ts')
/** The browser client, which the play page's build takes from the same release. */
export const WEB_CLIENT = 'ioquake3-web.tar.gz'

/** Whether `tag` names a release of the fork: its date, and a number after a dot from the day's second release on. */
export const isReleaseTag = (tag: string): boolean => /^engine-\d{4}-\d\d-\d\d(\.([2-9]|[1-9]\d+))?$/.test(tag)

const run = (command: string, args: string[]): string =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

/** The pin for a release built from `commit`: its archives, which must include every system's server and the client. */
export function pinOf(release: string, commit: string, assets: readonly Asset[]): Quake3EnginePin {
  const archives = assets.filter(({ name }) => name.endsWith('.tar.gz'))
  const missing = [...Object.values(builds), WEB_CLIENT].filter(name => !archives.some(asset => asset.name === name))
  if (missing.length) throw Error(`${release} has no ${missing.join(', ')}.`)
  return {
    release,
    commit,
    files: Object.fromEntries(archives.map(({ name, size, sha256 }) => [name, { size, sha256 }]))
  }
}

/** engine-pin.ts with `pin` in place of the one it has. */
export function withQuake3Pin(source: string, pin: Quake3EnginePin): string {
  const start = source.indexOf('export const QUAKE3_ENGINE_PIN')
  if (start < 0) throw Error('engine-pin.ts has no QUAKE3_ENGINE_PIN.')
  const files = Object.entries(pin.files).map(
    ([name, { size, sha256 }]) => `    '${name}': {\n      size: ${size},\n      sha256: '${sha256}'\n    }`
  )
  return `${source.slice(0, start)}export const QUAKE3_ENGINE_PIN: Quake3EnginePin = {
  release: '${pin.release}',
  commit: '${pin.commit}',
  files: {
${files.join(',\n')}
  }
}
`
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'no-backup': { type: 'boolean' } } })
  const [release] = positionals
  if (!release || !isReleaseTag(release))
    throw Error('Usage: npm run pin:quake3-engine -- engine-<yyyy-mm-dd>[.<n>] [--no-backup]')
  const view = ['release', 'view', release, '-R', QUAKE3_ENGINE_REPOSITORY, '--json', 'assets']
  const commit = run('gh', ['api', `repos/${QUAKE3_ENGINE_REPOSITORY}/commits/${release}`, '--jq', '.sha'])
  const pin = pinOf(release, commit, parseAssets(run('gh', view)))
  fs.writeFileSync(PIN_FILE, withQuake3Pin(fs.readFileSync(PIN_FILE, 'utf8'), pin))
  console.log(`Pinned ${release} (${commit.slice(0, 8)}) in src/games/quake3/engine-pin.ts.`)
  if (values['no-backup']) console.log('Its backup is not made. Finish it with: npm run backup')
  else await backUpPinned(quake3EngineRelease(release))
}

if (isEntry(import.meta.url)) await main()
