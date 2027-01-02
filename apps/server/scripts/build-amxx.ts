// Builds AMX Mod X and its plugins for this machine with native/build.py: npm run build:amxx.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundleName } from '../src/games/goldsrc/amxx.ts'
import { isEntry } from './entry.ts'

/** Where native/build.py puts this machine's bundle, and the desktop apps' build takes it from (package.json). */
const BUNDLE = fileURLToPath(new URL(`../build/${bundleName}`, import.meta.url))

/** The command that runs Python 3: Windows installs it as python, without a python3 command. */
export const pythonCommand = (platform: string = process.platform): string =>
  platform === 'win32' ? 'python' : 'python3'

export function buildAmxx(): void {
  execFileSync(pythonCommand(), [fileURLToPath(new URL('../native/build.py', import.meta.url))], { stdio: 'inherit' })
}

/**
 * Makes sure the bundle is there for the desktop app. It is built each time, so an app never ships an older one, unless
 * `built` says this commit's is in place already, as in CI (NOSTALGIA_AMXX_BUILT). Then a missing one is an error.
 */
export function prepareAmxx(built: boolean, bundle: string = BUNDLE, build: () => void = buildAmxx): void {
  if (!built) return build()
  // The last file native/build.py writes, so a build that stopped half way doesn't pass.
  const last = path.join(bundle, 'source', 'native-sources.tar.gz')
  if (!fs.existsSync(last)) throw Error(`NOSTALGIA_AMXX_BUILT is set, but there is no whole build in ${bundle}.`)
}

if (isEntry(import.meta.url)) buildAmxx()
