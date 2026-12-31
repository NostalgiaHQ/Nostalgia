// How an OpenArena server starts: the check of its files, and ioquake3's command line.
import path from 'node:path'
import type { Launch } from '../driver.ts'
import type { AdminDesk } from '../idtech3/desk.ts'
import { PASSWORD_FILE, writePassword } from '../password-file.ts'
import { validate } from './config.ts'
import { HOME, installed, ownFolder, serverFile } from './engine.ts'
import { BASE_GAME, missingPacks } from './game-folder.ts'
import { GAME_TYPES, type OpenArenaMode } from './modes.ts'
import type { Limits, OpenArenaSettings } from './settings.ts'

/** Checks the game's files are in `folder`: all of them, so also those of every map. */
export function checkData(folder: string): void {
  if (!folder) throw Error('Choose the folder with the game files first, under Game files.')
  const [first, ...more] = missingPacks(folder)
  if (first)
    throw Error(
      `Missing ${BASE_GAME}/${first}${more.length ? ` and ${more.length} more` : ''}. Download OpenArena under Game files.`
    )
}

/** What the players may vote on. The mode, the limits and the warm-up are the host's. */
const VOTES = '/map_restart/map/kick/clientkick/'

/** The game's `capturelimit` ends Capture the Flag by captures, and Elimination by the rounds a team won. */
export const captureLimit = (limits: Limits, mode: OpenArenaMode): number =>
  mode === 'oaelim' ? limits.rounds : limits.captures

/** The settings the server starts with, as the names and values of its console variables. */
export function startVariables(settings: OpenArenaSettings, root: string): [string, string][] {
  const { name, port, slots, lan, folder, mode, limits } = settings
  return [
    // The game's files are read where the host keeps them; everything the server writes goes to its engine folder.
    ['fs_basepath', folder],
    ['fs_homepath', path.join(root, HOME)],
    ['com_basegame', BASE_GAME],
    // Never 2, which announces it on ioquake3's public list, also for a listed server: that is for the site only.
    ['dedicated', '1'],
    ['net_ip', lan ? '0.0.0.0' : '127.0.0.1'],
    ['net_port', String(port)],
    ['sv_hostname', name],
    ['sv_maxclients', String(slots)],
    ['g_gametype', String(GAME_TYPES[mode])],
    ['fraglimit', String(limits.frags)],
    ['timelimit', String(limits.minutes)],
    ['capturelimit', String(captureLimit(limits, mode))],
    // The team modes put each player on the smaller team, as the browser's page has no menu of the game's to ask in.
    ['g_teamAutoJoin', '1'],
    ['g_voteNames', VOTES],
    // Bots play, and leave the chat to people.
    ['bot_nochat', '1'],
    // Players' games read only the packs the server has.
    ['sv_pure', '1'],
    // Colours as terminal codes, which Nostalgia Server takes out of each line, not as the game's own carets.
    ['com_ansiColor', '1']
  ]
}

/**
 * Rewrites the file a running server reads its password from. The game asks everyone for it again on each new map, so
 * players who are on without it leave then.
 */
export const refreshConfig = (root: string, { joinPassword }: OpenArenaSettings): void =>
  writePassword(ownFolder(root), `set g_password "${joinPassword}"`)

/** A start with the desk that the server's admins are at. */
export type OpenArenaLaunch = Launch & { desk?: AdminDesk }

/** Checks the settings and returns the command that starts the server. */
export function plan(data: unknown, root: string, desk?: AdminDesk): OpenArenaLaunch {
  const settings = validate((data ?? {}) as Record<string, unknown>)
  checkData(settings.folder)
  if (!installed(root)) throw Error('Install the engine first, under Game files.')
  refreshConfig(root, settings)
  const relay: [string, string][] = desk ? [['nostalgia_relay', desk.secret]] : []
  const args = [
    ...[...startVariables(settings, root), ...relay].flatMap(([name, value]) => ['+set', name, value]),
    '+exec',
    PASSWORD_FILE,
    '+map',
    settings.map
  ]
  return { file: serverFile(root), args, options: { cwd: root, env: { ...process.env } }, desk }
}
