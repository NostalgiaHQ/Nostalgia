// How a GoldSrc game's server starts on Xash3D: the engine's program, its command line and the console variables every
// such server has. What a game adds is in cs16/launch.ts, and in built-launch.ts for the games whose library we build.
import path from 'node:path'
import { type ConsoleKind, consoleKind } from '../../main/console.ts'
import { build } from '../../main/runtime.ts'
import { READ_PASSWORD, writePassword } from '../password-file.ts'
import type { CommonSettings } from '../../shared/types.ts'
import type { Mod } from './query.ts'

/**
 * The engine's network cvars. A listed server sends heartbeats to Xash3D's master servers (public) and takes players
 * from any address; otherwise sv_lan turns away everyone outside private networks.
 */
export const networkCvars = (listed: boolean): string[] => [
  'sv_lan ' + (listed ? '0' : '1'),
  'public ' + (listed ? '1' : '0')
]

/**
 * Joins from one address that may be loading at once (Xash3D FWGS's sv_connect_max_per_ip, 3 by default): none, as
 * an address names no one here. Every web player comes from one address, the host's play page bridge (127.0.0.1),
 * and a school or a household shares one too, so a limit turns real players away. Joins
 * that never finish still time out, and a server fills only to its slots.
 */
export const JOINS_PER_ADDRESS = 0

/**
 * Whether a join that never finishes gets its address banned (Xash3D FWGS's sv_connect_timeout_ban, on by default):
 * never. The engine drops such a join after a minute, then bans the address for two, which also throws out everyone
 * playing from it. One web player closing the page while loading would take every other one along, and this app's own
 * queries, from the same address, would go unanswered.
 */
export const BAN_UNFINISHED_JOINS = 0

/** Gives the server in the game folder `folder` what players type to join; '' lets anyone in. */
export const writeJoinPassword = (folder: string, joinPassword: string): void =>
  writePassword(folder, `sv_password "${joinPassword}"`)

/** The lines of server.cfg every GoldSrc game's server has. */
export const commonConfig = ({ name, listed }: Pick<CommonSettings, 'name' | 'listed'>): string[] => [
  `hostname "${name}"`,
  READ_PASSWORD,
  ...networkCvars(listed),
  'sv_cheats 0',
  'sv_aim 0',
  // Server browsers' queries, per address: they stop a server being used to flood someone else with replies, and
  // limit no player.
  'sv_query_rate_limit 4',
  'sv_connect_max_per_ip ' + JOINS_PER_ADDRESS,
  'sv_connect_timeout_ban ' + BAN_UNFINISHED_JOINS
]

/**
 * The command line that starts a server of the game in the folder `mod`. The game's own files are read from the
 * settings' folder, and everything the server writes goes to its engine folder.
 */
export const serverArgs = ({ port, map, slots, lan, listed, folder }: CommonSettings, mod: Mod): string[] => [
  '-dedicated',
  '-nowriteconfig',
  '-noip6',
  '-ip',
  lan ? '0.0.0.0' : '127.0.0.1',
  '-port',
  String(port),
  '-rodir',
  folder,
  '-game',
  mod,
  '+sv_lan',
  listed ? '0' : '1',
  '+public',
  listed ? '1' : '0',
  '+maxplayers',
  String(slots),
  '+map',
  map
]

/**
 * The engine's program in an engine folder, the environment it needs to find its libraries on this OS, and how its
 * console is reached there.
 */
export function engineProcess(root: string): { file: string; env: NodeJS.ProcessEnv; console: ConsoleKind } {
  if (!build) throw Error('Nostalgia Server has no engine build for this system.')
  const env = { ...process.env }
  if (process.platform === 'darwin') {
    env.DYLD_LIBRARY_PATH = root
    env.DYLD_FRAMEWORK_PATH = root
  } else if (process.platform === 'linux') {
    env.LD_LIBRARY_PATH = root
  }
  return { file: path.join(root, build[2]), env, console: consoleKind }
}
