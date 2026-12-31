// The settings file a Wolfenstein: Enemy Territory server reads as it starts: every setting, each time. The game keeps
// many of its settings from one run to the next and has files of rules of its own, and neither may decide for the host.
// launch.ts writes the file for this user only, as it holds the console's password. What the engine must know before it
// reads any file, such as its folders and its port, is on its command line, and the join password has a file of its own.
import { botVariables } from './bots.ts'
import { ruleVariables, type Variable } from './options.ts'
import type { EtSettings } from './settings.ts'

/** The file, in the server's own game folder. */
export const SERVER_FILE = 'nostalgia_server.cfg'

/** What every server has, whatever its host chose. */
const FIXED: readonly Variable[] = [
  // None of the game's own files of rules.
  ['g_customConfig', ''],
  // Players' files come from Nostalgia Server, and the server is on Nostalgia's list only.
  ['sv_allowDownload', '0'],
  ['sv_wwwDownload', '0'],
  ['sv_advert', '0'],
  // Everyone who plays in a browser has the same address. A limit for each would shut them out.
  ['sv_ipMaxClients', '0'],
  // The same, and it would hold up the server's own console.
  ['sv_protect', '0'],
  // Set, bots count as the host's own game, which nobody can kick.
  ['g_protect', '0'],
  // Players' complaints about a teammate end in a kick that bans the address.
  ['g_complaintlimit', '0'],
  // It drops what a player asks for without a word. The game itself keeps the chat from being flooded.
  ['sv_floodProtect', '0'],
  // The game's time starts over on each map. Counting on, it would end after three weeks and send everyone away.
  ['sv_serverTimeReset', '1'],
  // Nobody has to say they are ready: the match starts after the warm-up.
  ['g_doWarmup', '0'],
  ['match_warmupDamage', '0'],
  ['match_timeoutcount', '0'],
  // No share of a team for the heavy weapons together, as each has a limit. Airstrikes and artillery are the game's own.
  ['g_heavyWeaponRestriction', '100'],
  ['team_maxAirstrikes', '0'],
  ['team_maxArtillery', '0'],
  ['team_maxRiflegrenades', '-1'],
  ['team_maxLandmines', '10'],
  ['team_maxSoldiers', '-1'],
  ['team_maxMedics', '-1'],
  ['team_maxEngineers', '-1'],
  ['team_maxFieldops', '-1'],
  ['team_maxCovertops', '-1'],
  ['team_maxplayers', '0'],
  ['g_maxlives', '0'],
  // Nobody is sent away for standing still or watching.
  ['g_inactivity', '0'],
  ['g_spectatorInactivity', '0'],
  // No log of its own: it would hold what Nostalgia Server hides (lines.ts).
  ['g_log', ''],
  // Nobody becomes a referee, and no slot is kept for anyone.
  ['refereePassword', 'none'],
  ['shoutcastPassword', 'none'],
  ['sv_privateClients', '0'],
  ['sv_privatePassword', ''],
  // The game welcomes players with a sample text unless it has another.
  ['server_motd0', '']
]

/** A console line that gives a variable its value. No value here can hold a quote (games/settings.ts). */
export const setLine = ([name, value]: Variable): string => `set ${name} "${value}"`

/** What a host's settings make of the server, beyond its bots. A running server takes each of them. */
const hostVariables = ({ name, rules }: Pick<EtSettings, 'name' | 'rules'>): Variable[] => [
  ['sv_hostname', name],
  ...ruleVariables(rules)
]

export type Secrets = {
  /** What the server's console is reached with, new at each start. */
  rconPassword: string
  /** What the game's code starts its lines for the admins' desk with (idtech3/desk.ts). */
  relay?: string
}

/** The file's text. */
export function serverConfig(settings: EtSettings, { rconPassword, relay }: Secrets): string {
  const variables: Variable[] = [
    ['rconPassword', rconPassword],
    ...(relay ? [['nostalgia_relay', relay] satisfies Variable] : []),
    ...FIXED,
    ...hostVariables(settings),
    // Nobody is on as it starts.
    ...botVariables(settings, 0)
  ]
  return ['// Written by Nostalgia Server at each start.', ...variables.map(setLine), ''].join('\n')
}

/** The console lines that bring a running server from one state of its settings to the next. */
export function changedLines(from: EtSettings, to: EtSettings): string[] {
  const had = new Map(hostVariables(from))
  return hostVariables(to)
    .filter(([name, value]) => had.get(name) !== value)
    .map(setLine)
}
