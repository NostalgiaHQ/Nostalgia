// Day of Defeat's rules as its Rules section shows them, and the console variables each one is. Pure, so pages may
// import it.
import type { TeamInfo } from '../game.ts'
import type { DodRole, DodRules } from './settings.ts'

type Named<T> = { [Key in keyof DodRules]: DodRules[Key] extends T ? Key : never }[keyof DodRules]
/** The rules that are on or off. */
export type DodSwitch = Named<boolean>

/** Where an admin can move players. The British play as the Allies. The ids are the admin plugin's (cmd_team). */
export const TEAMS: readonly TeamInfo[] = [
  { id: 'Allies', name: 'Allies' },
  { id: 'Axis', name: 'Axis' },
  { id: 'SPEC', name: 'Spectators' }
]

/** The minutes the time limit walks through. 0 is no limit. */
export const MINUTE_STEPS: readonly number[] = [0, 10, 15, 20, 25, 30, 45, 60]

export const SWITCHES: readonly { rule: DodSwitch; label: string; hint?: string }[] = [
  { rule: 'friendlyFire', label: 'Friendly fire', hint: 'Players can hurt their own team.' },
  {
    rule: 'kickTeamKillers',
    label: 'Kick team killers',
    hint: 'The third team mate a player kills in a row gets them kicked.'
  },
  { rule: 'evenTeams', label: 'Even teams', hint: 'Nobody can join a team that is two players ahead.' },
  { rule: 'teamCamera', label: 'Watch your own team only', hint: 'The dead can’t look at the enemy.' },
  { rule: 'footsteps', label: 'Footsteps' }
]

/** Each role's classes, by the end of the game's `mp_limit` variables, and the weapons a player knows them by. */
export const ROLES: readonly { role: DodRole; label: string; hint: string; classes: readonly string[] }[] = [
  {
    role: 'assault',
    label: 'Assault',
    hint: 'Thompson, Grease Gun, Sten, MP40, StG 44',
    classes: ['alliesthompson', 'alliesgreasegun', 'britassault', 'axismp40', 'axismp44']
  },
  { role: 'support', label: 'Automatic rifles', hint: 'BAR, FG 42', classes: ['alliesbar', 'axisfg42'] },
  {
    role: 'snipers',
    label: 'Snipers',
    hint: 'Springfield, Enfield, Karabiner and FG 42 with a scope',
    classes: ['alliesspring', 'britsniper', 'axisscopedkar', 'axisfg42s']
  },
  {
    role: 'machineGunners',
    label: 'Machine gunners',
    hint: '.30 cal, Bren, MG 34, MG 42',
    classes: ['allies30cal', 'britmg', 'axismg34', 'axismg42']
  },
  {
    role: 'rockets',
    label: 'Rocket launchers',
    hint: 'Bazooka, PIAT, Panzerschreck',
    classes: ['alliesbazooka', 'britpiat', 'axispschreck']
  }
]

/** The game has these in its lists, but nobody can choose them. */
const CLOSED: readonly string[] = ['alliesmortar', 'axismortar', 'britmortar']

/** The values a role's limit walks through: none at all, then more, then no limit. */
export const CLASS_STEPS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 8, 10, -1]

/** "No limit", "20 min". */
export const formatMinutes = (minutes: number): string => (minutes ? `${minutes} min` : 'No limit')

/** "No limit", "None", "2 of each". */
export const formatClass = (limit: number): string =>
  limit < 0 ? 'No limit' : limit === 0 ? 'None' : `${limit} of each`

/** The next of `steps` up or down from `current`, or `current` at either end. */
export function stepThrough(steps: readonly number[], current: number, direction: 1 | -1): number {
  // No limit is the most there is, wherever a list has it.
  const size = (value: number) => (value < 0 ? Infinity : value)
  const next =
    direction > 0
      ? steps.find(value => size(value) > size(current))
      : steps.findLast(value => size(value) < size(current))
  return next ?? current
}

/** The rules as console lines. */
export const ruleCvars = (rules: DodRules): string[] => [
  `mp_timelimit ${rules.minutes}`,
  `mp_friendlyfire ${Number(rules.friendlyFire)}`,
  // Each team kill counts 2, and a kill of an enemy starts the count over.
  `mp_tkpenalty ${rules.kickTeamKillers ? 6 : 0}`,
  `mp_teamlimit ${rules.evenTeams ? 2 : 0}`,
  // Either of the two keeps a dead player with their team.
  `mp_forcecamera ${Number(rules.teamCamera)}`,
  `mp_forcechasecam ${Number(rules.teamCamera)}`,
  `mp_footsteps ${Number(rules.footsteps)}`,
  ...ROLES.flatMap(({ role, classes }) => classes.map(name => `mp_limit${name} ${rules.classes[role]}`)),
  ...CLOSED.map(name => `mp_limit${name} 0`)
]
