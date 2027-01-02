// How a Wolfenstein: Enemy Territory server starts: the check of its files, the settings file it reads, and the command
// line of ET: Legacy's dedicated server.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Launch } from '../driver.ts'
import { etSpots } from '../../main/advert.ts'
import { packSigns } from '../idtech3/advert-pack.ts'
import type { AdminDesk } from '../idtech3/desk.ts'
import { PASSWORD_FILE, writePassword } from '../password-file.ts'
import { validate } from './config.ts'
import { HOME, installed, MOD, modFolder, serverFile } from './engine.ts'
import { checkData } from './game-folder.ts'
import { GAME_TYPES } from './modes.ts'
import type { Variable } from './options.ts'
import { checkOwnMap } from './own-maps.ts'
import { type Secrets, SERVER_FILE, serverConfig } from './server-config.ts'
import type { EtSettings } from './settings.ts'

/** The longest command line the engine reads, in bytes. It cuts off the rest without a word. */
const LINE_MAX = 1023

/**
 * What the engine has to know before it reads a file: its folders, its port and what it only takes as it starts. The
 * rest is in the settings file.
 */
const startVariables = ({ folder, lan, port, slots, mode }: EtSettings, root: string): Variable[] => [
  // The game's files are read where the host keeps them; everything the server writes goes to its engine folder.
  ['fs_basepath', folder],
  ['fs_homepath', path.join(root, HOME)],
  ['fs_game', MOD],
  // Never 2, which announces it on the game's public lists, also for a listed server: that is for the site only.
  ['dedicated', '1'],
  ['net_ip', lan ? '0.0.0.0' : '127.0.0.1'],
  ['net_port', String(port)],
  ['sv_maxclients', String(slots)],
  ['g_gametype', String(GAME_TYPES[mode])],
  // Players' games read only the packs the server has: the game's own and the engine's.
  ['sv_pure', '1'],
  // The game's own colours, which tell a message from a line that only looks like one (chat.ts).
  ['com_ansiColor', '0'],
  // It reads nothing from a terminal: its console is reached over its port (main/rcon.ts).
  ['ttycon', '0']
]

/** The engine starts a new command at each plus sign, also in the middle of a folder's name, and knows no way around it. */
function checkFolders(folders: readonly string[]): void {
  const bad = folders.find(folder => /[+"\r\n]/.test(folder))
  if (bad)
    throw Error(`Enemy Territory's server can't use a folder with a plus sign or a quote in its path: ${bad}. Move it.`)
}

/** Rewrites the file a running server reads its password from. */
export const refreshConfig = (root: string, { joinPassword }: EtSettings): void =>
  writePassword(modFolder(root), `set g_password "${joinPassword}"`)

/** Writes the settings file, for this user only: whoever has the console's password runs the server. */
function writeConfig(root: string, settings: EtSettings, secrets: Secrets): void {
  const file = path.join(modFolder(root), SERVER_FILE)
  fs.mkdirSync(modFolder(root), { recursive: true })
  // A file from before keeps the rights it had, and would hold the password with them for a moment.
  fs.rmSync(file, { force: true })
  fs.writeFileSync(file, serverConfig(settings, secrets), { mode: 0o600 })
}

/** A start with the server's admins (idtech3/desk.ts). */
export type EtLaunch = Launch & { desk?: AdminDesk }

/**
 * Checks the settings, writes the files the server reads and returns the command that starts it. `bundle` is what the app
 * ships beside the engine, with Nostalgia's signs.
 */
export function plan(data: unknown, root: string, desk?: AdminDesk, bundle: string | null = null): EtLaunch {
  const settings = validate((data ?? {}) as Record<string, unknown>)
  checkData(settings.folder)
  checkFolders([settings.folder, root])
  if (!installed(root)) throw Error('Install the engine first, under Game files.')
  checkOwnMap(modFolder(root), settings.map)
  const args = [
    ...startVariables(settings, root).flatMap(([name, value]) => ['+set', name, value]),
    '+exec',
    SERVER_FILE,
    '+exec',
    PASSWORD_FILE,
    '+map',
    settings.map
  ]
  // The engine puts a space after each, and quotes around those that have one.
  const length = args.reduce((sum, arg) => sum + Buffer.byteLength(arg) + (arg.includes(' ') ? 3 : 1), 0)
  if (length > LINE_MAX) throw Error("The game's folder has too long a path for Enemy Territory's server. Move it.")
  const password = crypto.randomBytes(24).toString('hex')
  writeConfig(root, settings, { rconPassword: password, relay: desk?.secret })
  refreshConfig(root, settings)
  packSigns(modFolder(root), bundle, etSpots)
  return {
    file: serverFile(root),
    args,
    options: { cwd: root, env: { ...process.env } },
    console: { kind: 'rcon', password },
    desk
  }
}
