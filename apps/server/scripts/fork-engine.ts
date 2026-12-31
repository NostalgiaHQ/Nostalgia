// Moves Nostalgia to another release of one of our engine forks, by hand: what pin-quake3-engine.ts and pin-et-engine.ts
// share. A fork builds the server for each system and the browser client in its CI, and a tag there that starts with
// engine- publishes them as a release. This reads that release, writes the game's engine-pin.ts with each file's size and
// SHA-256, and copies the release to the backup.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import type { ForkRelease } from '../src/games/pinned-engine.ts'
import { type Asset, backUpPinned, parseAssets, type Release } from './backup.ts'

export type Fork = {
  /** The game's folder in src/games, whose engine-pin.ts holds the pin, and the pin's name there. */
  game: string
  constant: string
  /** A release of it, on GitHub and in the backup. */
  release(tag: string): Release
  /** The release's file for each system's server. */
  builds: Readonly<Record<string, string>>
  /** The browser client, which the play page's build takes from the same release. */
  web: string
  /** The npm script that moves this pin. */
  command: string
}

/** Whether `tag` names a release of a fork: its date, and a number after a dot from the day's second release on. */
export const isReleaseTag = (tag: string): boolean => /^engine-\d{4}-\d\d-\d\d(\.([2-9]|[1-9]\d+))?$/.test(tag)

const run = (command: string, args: string[]): string =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

/** The pin for a release built from `commit`: its archives, which must include every system's server and the client. */
export function pinOf(
  { builds, web }: Pick<Fork, 'builds' | 'web'>,
  release: string,
  commit: string,
  assets: readonly Asset[]
): ForkRelease {
  const archives = assets.filter(({ name }) => name.endsWith('.tar.gz'))
  const wanted = [...new Set([...Object.values(builds), web])]
  const missing = wanted.filter(name => !archives.some(asset => asset.name === name))
  if (missing.length) throw Error(`${release} has no ${missing.join(', ')}.`)
  return {
    release,
    commit,
    files: Object.fromEntries(archives.map(({ name, size, sha256 }) => [name, { size, sha256 }]))
  }
}

/** A game's engine-pin.ts with `pin` in place of the one it has, which is the last thing in it. */
export function withForkPin(source: string, constant: string, pin: ForkRelease): string {
  const declared = new RegExp(`^export const ${constant}: \\w+ = `, 'm').exec(source)
  if (!declared) throw Error(`engine-pin.ts has no ${constant}.`)
  const files = Object.entries(pin.files).map(
    ([name, { size, sha256 }]) => `    '${name}': {\n      size: ${size},\n      sha256: '${sha256}'\n    }`
  )
  return `${source.slice(0, declared.index)}${declared[0]}{
  release: '${pin.release}',
  commit: '${pin.commit}',
  files: {
${files.join(',\n')}
  }
}
`
}

/** Pins the release the command line names, and copies it to the backup unless it says --no-backup. */
export async function pinFork(fork: Fork): Promise<void> {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'no-backup': { type: 'boolean' } } })
  const [tag] = positionals
  if (!tag || !isReleaseTag(tag))
    throw Error(`Usage: npm run ${fork.command} -- engine-<yyyy-mm-dd>[.<n>] [--no-backup]`)
  const release = fork.release(tag)
  const view = ['release', 'view', tag, '-R', release.repository, '--json', 'assets']
  const commit = run('gh', ['api', `repos/${release.repository}/commits/${tag}`, '--jq', '.sha'])
  const pin = pinOf(fork, tag, commit, parseAssets(run('gh', view)))
  const file = `src/games/${fork.game}/engine-pin.ts`
  const pinFile = path.join(import.meta.dirname, '..', file)
  fs.writeFileSync(pinFile, withForkPin(fs.readFileSync(pinFile, 'utf8'), fork.constant, pin))
  console.log(`Pinned ${tag} (${commit.slice(0, 8)}) in ${file}.`)
  if (values['no-backup']) console.log('Its backup is not made. Finish it with: npm run backup')
  else await backUpPinned(release)
}
