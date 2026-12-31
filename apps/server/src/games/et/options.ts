// Wolfenstein: Enemy Territory's rules as its Rules section shows them, and the console variables each one is. Pure, so
// pages may import it.
import type { EtRules, EtWeapon } from './settings.ts'

type Named<T> = { [Key in keyof EtRules]: EtRules[Key] extends T ? Key : never }[keyof EtRules]
/** The rules that are on or off. */
export type EtSwitch = Named<boolean>

/** The name and value of a console variable. */
export type Variable = readonly [name: string, value: string]

/** The minutes the time limit walks through. 0 is the map's own. */
export const MINUTE_STEPS: readonly number[] = [0, 10, 15, 20, 25, 30, 45, 60]

/** The seconds the warm-up walks through. 0 is none. */
export const WARMUP_STEPS: readonly number[] = [0, 10, 20, 30, 45, 60, 90, 120]

/** The values a weapon's limit walks through: none at all, then more, then no limit. */
export const WEAPON_STEPS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 8, -1]

export const SWITCHES: readonly { rule: EtSwitch; label: string; hint?: string }[] = [
  { rule: 'friendlyFire', label: 'Friendly fire', hint: 'Players can hurt their own team.' },
  { rule: 'evenTeams', label: 'Even teams', hint: 'Nobody can join the larger team.' },
  {
    rule: 'votes',
    label: 'Players’ votes',
    hint: 'For another map, a new match or mixed teams. Never to kick someone.'
  }
]

/** The weapons a host can limit, with the names players know them by and the variable each limit is. */
export const WEAPONS: readonly { weapon: EtWeapon; label: string; hint?: string; variable: string }[] = [
  { weapon: 'rockets', label: 'Rocket launchers', hint: 'Panzerfaust, Bazooka', variable: 'team_maxRockets' },
  { weapon: 'mortars', label: 'Mortars', hint: 'Granatwerfer, Mortar', variable: 'team_maxMortars' },
  { weapon: 'machineGuns', label: 'Machine guns', hint: 'MG 42, Browning', variable: 'team_maxMachineguns' },
  { weapon: 'flamethrowers', label: 'Flamethrowers', variable: 'team_maxFlamers' }
]

/** "The map's own", "20 min". */
export const formatTime = (minutes: number): string => (minutes ? `${minutes} min` : 'The map’s own')

/** "None", "30 s". */
export const formatWarmup = (seconds: number): string => (seconds ? `${seconds} s` : 'None')

/** "No limit", "None", "2 per team". */
export const formatWeapon = (limit: number): string =>
  limit < 0 ? 'No limit' : limit === 0 ? 'None' : `${limit} per team`

/** What players can vote for, by the end of the game's `vote_allow` variables, where a host lets them vote. */
const VOTES: readonly string[] = [
  'map',
  'maprestart',
  'matchreset',
  'shuffleteams',
  'shuffleteams_norestart',
  'swapteams',
  'surrender',
  'poll',
  'cointoss'
]

/**
 * What they never can: the rules are the host's, and a kick would shut out everyone who plays in a browser, as the game
 * bans the address for five minutes and theirs is the same. The next map is the one that is on until its last match
 * (run.ts), so a vote for it would only start the match again, and a server without campaigns has none to vote for.
 */
const NO_VOTES: readonly string[] = [
  'kick',
  'nextmap',
  'referee',
  'muting',
  'mutespecs',
  'config',
  'gametype',
  'friendlyfire',
  'timelimit',
  'warmupdamage',
  'antilag',
  'balancedteams',
  'restartcampaign',
  'nextcampaign'
]

/** The rules as console variables. A time limit counts from the next match on, and the others at once. */
export const ruleVariables = (rules: EtRules): Variable[] => [
  ['g_userTimeLimit', String(rules.minutes)],
  ['g_friendlyFire', String(Number(rules.friendlyFire))],
  ['g_teamForceBalance', String(Number(rules.evenTeams))],
  ['g_warmup', String(rules.warmup)],
  ...WEAPONS.map(({ weapon, variable }): Variable => [variable, String(rules.weapons[weapon])]),
  ...VOTES.map((vote): Variable => [`vote_allow_${vote}`, String(Number(rules.votes))]),
  ...NO_VOTES.map((vote): Variable => [`vote_allow_${vote}`, '0'])
]
