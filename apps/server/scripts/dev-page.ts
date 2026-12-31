// Runs the Docker image's control page on this computer without Docker, for development: builds the page and the play
// page, gets what the image carries (the engines and the map pack, once, and again when their pins move) and starts it at
// http://localhost:8080/. Ctrl+C stops it and its game servers.
//   npm run dev:page --prefix apps/server
// Everything it keeps is in .cache/local-docker; its data folder there stands for the image's volume. Its servers are never
// listed, and any variable set outside wins over the ones here.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { bundleName } from '../src/games/goldsrc/amxx.ts'
import * as et from '../src/games/et/engine.ts'
import { engine as openarena } from '../src/games/openarena/engine.ts'
import * as quake3 from '../src/games/quake3/engine.ts'
import * as xash from '../src/main/runtime.ts'
import { STAMP } from '../src/web/seed.ts'
import { isEntry } from './entry.ts'

const APP = path.join(import.meta.dirname, '..')
const REPO = path.join(APP, '../..')

/** What the control page reads, for a page that keeps everything in `home`. `outside` wins, as in the image. */
export const pageEnvironment = (home: string, outside: NodeJS.ProcessEnv): NodeJS.ProcessEnv => ({
  NOSTALGIA_DATA: path.join(home, 'data'),
  NOSTALGIA_ENGINE: path.join(home, 'engine-v1'),
  NOSTALGIA_QUAKE3_SEED: path.join(home, 'quake3-engine-v1'),
  NOSTALGIA_ET_SEED: path.join(home, 'et-engine-v1'),
  NOSTALGIA_OPENARENA_SEED: path.join(home, 'openarena-engine-v1'),
  NOSTALGIA_MAP_PACK: path.join(home, 'map-pack'),
  // Built by `npm run build:amxx`; without it, servers start with no plugins.
  NOSTALGIA_AMXX: path.join(APP, 'build', bundleName),
  NOSTALGIA_LISTED: '0',
  NOSTALGIA_REGISTRY: '0',
  // The desktop app has 27023, so both can run at once.
  NOSTALGIA_SERVICES_PORT: '27123',
  ...outside
})

type Engine = { installed(root: string): boolean; outdated(root: string): boolean }

/**
 * Whether to put a new engine in `root`: it is missing, unstamped after a cut install, or not the pinned one. Never
 * outside `home`: a folder named by a variable is the developer's own, and a new engine replaces all that is there.
 */
export const needsEngine = (home: string, root: string, { installed, outdated }: Engine): boolean =>
  path.dirname(path.resolve(root)) === path.resolve(home) &&
  (!installed(root) || !fs.existsSync(path.join(root, STAMP)) || outdated(root))

/** Gives a new data folder the game files `npm run setup` linked. Without them the page offers its own ways. */
export function linkGame(data: string, files: string): boolean {
  const game = path.join(data, 'game')
  if (fs.lstatSync(game, { throwIfNoEntry: false }) || !fs.existsSync(files)) return false
  fs.mkdirSync(data, { recursive: true })
  // A junction on Windows needs no symbolic link privilege.
  fs.symlinkSync(fs.realpathSync(files), game, process.platform === 'win32' ? 'junction' : 'dir')
  return true
}

function main(): void {
  const home = path.join(REPO, '.cache', 'local-docker')
  const env = pageEnvironment(home, process.env)
  const run = (...args: string[]) => execFileSync(process.execPath, args, { cwd: APP, stdio: 'inherit' })
  const engines: [string | undefined, Engine, string][] = [
    [env.NOSTALGIA_ENGINE, xash, 'install-engine.ts'],
    [env.NOSTALGIA_QUAKE3_SEED, quake3, 'install-quake3-engine.ts'],
    [env.NOSTALGIA_ET_SEED, et, 'install-et-engine.ts'],
    [env.NOSTALGIA_OPENARENA_SEED, openarena, 'install-openarena-engine.ts']
  ]
  for (const [root, engine, script] of engines) {
    if (!root || !needsEngine(home, root, engine)) continue
    // The installers put a whole engine in place of none. Only copies of it hold a server's own files.
    fs.rmSync(root, { recursive: true, force: true })
    fs.mkdirSync(path.dirname(root), { recursive: true })
    run(path.join('scripts', script), root)
  }
  if (!process.env.NOSTALGIA_MAP_PACK) run(path.join('scripts', 'fetch-maps.ts'), env.NOSTALGIA_MAP_PACK!)
  if (linkGame(env.NOSTALGIA_DATA!, path.join(APP, 'server-data'))) console.log('Linked the game files.')
  run(path.join('scripts', 'build.ts'), '--web')
  run(path.join(REPO, 'node_modules/tsx/dist/cli.mjs'), path.join(REPO, 'apps/play/scripts/build.ts'), 'dist-web/play')

  const page = spawn(process.execPath, [path.join('dist-web', 'web.cjs')], { cwd: APP, env, stdio: 'inherit' })
  // The page stops its game servers first. Ctrl+C reaches it from the terminal too, and it takes the second as the same.
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => page.kill(signal))
  page.on('exit', code => process.exit(code ?? 0))
}

if (isEntry(import.meta.url)) main()
