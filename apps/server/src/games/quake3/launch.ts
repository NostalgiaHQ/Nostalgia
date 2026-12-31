// How a Quake III Arena server starts: the check of its files, and ioquake3's command line.
import path from 'node:path'
import type { Launch } from '../driver.ts'
import { quake3Spots } from '../../main/advert.ts'
import { packSigns } from '../idtech3/advert-pack.ts'
import type { AdminDesk } from '../idtech3/desk.ts'
import { PASSWORD_FILE, writePassword } from '../password-file.ts'
import { validate } from './config.ts'
import { installed, packCode, serverFile } from './engine.ts'
import { BASE_GAME, editionIn, missingPacks, PACK } from './game-folder.ts'
import { DEMO_MAPS } from './maps.ts'
import { GAME_TYPES } from './modes.ts'
import type { Edition, Quake3Settings } from './settings.ts'

/** The folder in the engine folder that the server writes to, and reads its game code from. */
export const HOME = 'home'

/**
 * Checks the game's files are in `folder`, and that they have `map`. `edition` is the one a running server plays, which
 * the folder may have outgrown.
 */
export function checkData(folder: string, map: string, edition: Edition | null = editionIn(folder)): void {
  if (!folder) throw Error('Choose the folder with the game files first, under Game files.')
  if (!edition) {
    const missing = missingPacks(folder)
    // The main pack is there, as from a CD, without the patch.
    if (!missing.includes(PACK)) {
      throw Error(
        `${BASE_GAME.full} lacks ${missing.join(', ')}. The full game needs id Software's free 1.32 patch, which has them.`
      )
    }
    throw Error(
      `Missing ${BASE_GAME.full}/${PACK} (the full game) or ${BASE_GAME.demo}/${PACK} (the demo). ` +
        'Choose the folder that holds baseq3 or demoq3.'
    )
  }
  if (edition === 'demo' && !DEMO_MAPS.includes(map)) throw Error(`${map} is not in the demo. It needs the full game.`)
}

/** Why a server can't run its mode with the files in its folder: the demo has no Capture the Flag map. */
export function modeProblem({ mode, folder }: Pick<Quake3Settings, 'mode' | 'folder'>): string | undefined {
  return mode === 'q3ctf' && editionIn(folder) === 'demo'
    ? 'Capture the Flag needs the full game: the demo has no map for it.'
    : undefined
}

export function checkMaps({ folder, map, rotate, pool }: Quake3Settings): void {
  checkData(folder, map)
  if (rotate) for (const entry of pool) checkData(folder, entry.map)
}

/** The settings the server starts with, as the names and values of its console variables. */
export function startVariables(settings: Quake3Settings, root: string, base: string): [string, string][] {
  const { name, port, slots, lan, folder, mode, limits } = settings
  return [
    // The game's files are read where the host keeps them; everything the server writes goes to its engine folder.
    ['fs_basepath', folder],
    ['fs_homepath', path.join(root, HOME)],
    ['com_basegame', base],
    // Never 2, which announces it on ioquake3's public list, also for a listed server: that is for the site only.
    ['dedicated', '1'],
    ['net_ip', lan ? '0.0.0.0' : '127.0.0.1'],
    ['net_port', String(port)],
    ['sv_hostname', name],
    ['sv_maxclients', String(slots)],
    ['g_gametype', String(GAME_TYPES[mode])],
    ['fraglimit', String(limits.frags)],
    ['timelimit', String(limits.minutes)],
    ['capturelimit', String(limits.captures)],
    // The team modes put each player on the smaller team. On its own the game leaves them watching until they pick a side
    // in its menu, which the browser's page doesn't have.
    ['g_teamAutoJoin', '1'],
    // Bots play, and leave the chat to people.
    ['bot_nochat', '1'],
    // Players' games read only the packs the server has: the game's own and the engine's game code (packCode).
    ['sv_pure', '1'],
    // Colours as terminal codes, which Nostalgia Server takes out of each line, not as the game's own carets.
    ['com_ansiColor', '1']
  ]
}

/** The game folder the server writes to, in its own engine folder. */
const ownFolder = (root: string, folder: string): string =>
  path.join(root, HOME, BASE_GAME[editionIn(folder) ?? 'full'])

/**
 * Rewrites the file a running server reads its password from. The game asks everyone for it again on each new map, so
 * players who are on without it leave then.
 */
export const refreshConfig = (root: string, { folder, joinPassword }: Quake3Settings): void =>
  writePassword(ownFolder(root, folder), `set g_password "${joinPassword}"`)

/** A start with the desk that the server's admins are at (desk.ts). */
export type Quake3Launch = Launch & { desk?: AdminDesk }

/**
 * Checks the settings, packs the game code and Nostalgia's signs where the server reads them and returns the command that
 * starts it. `bundle` is what the app ships beside the engine, with the signs.
 */
export function plan(data: unknown, root: string, desk?: AdminDesk, bundle: string | null = null): Quake3Launch {
  const settings = validate((data ?? {}) as Record<string, unknown>)
  checkMaps(settings)
  const problem = modeProblem(settings)
  if (problem) throw Error(problem)
  if (!installed(root)) throw Error('Install the engine first, under Game files.')
  // checkMaps found one of them.
  const base = BASE_GAME[editionIn(settings.folder) ?? 'full']
  // The demo's own game code doesn't fit ioquake3, and the full game's is older: the engine's goes first.
  packCode(root, ownFolder(root, settings.folder))
  packSigns(ownFolder(root, settings.folder), bundle, quake3Spots)
  refreshConfig(root, settings)
  const relay: [string, string][] = desk ? [['nostalgia_relay', desk.secret]] : []
  const args = [
    ...[...startVariables(settings, root, base), ...relay].flatMap(([name, value]) => ['+set', name, value]),
    '+exec',
    PASSWORD_FILE,
    '+map',
    settings.map
  ]
  return { file: serverFile(root), args, options: { cwd: root, env: { ...process.env } }, desk }
}
