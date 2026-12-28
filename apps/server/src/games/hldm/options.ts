// Half-Life Deathmatch's rules as its Rules section shows them, and the console variable each one is. Pure, so pages
// may import it.
import type { TeamInfo } from '../game.ts'
import { type HldmMode, TEAM_IDS } from './modes.ts'
import type { HldmRules } from './settings.ts'

type Named<T> = { [Key in keyof HldmRules]: HldmRules[Key] extends T ? Key : never }[keyof HldmRules]
/** The rules that are on or off, and those that are a number. */
export type HldmSwitch = Named<boolean>
export type HldmLimit = Named<number>

/** Each rule's console variable. */
export const RULE_CVARS: Readonly<Record<keyof HldmRules, string>> = {
  frags: 'mp_fraglimit',
  minutes: 'mp_timelimit',
  friendlyFire: 'mp_friendlyfire',
  fallDamage: 'mp_falldamage',
  weaponStay: 'mp_weaponstay',
  flashlight: 'mp_flashlight',
  footsteps: 'mp_footsteps',
  forceRespawn: 'mp_forcerespawn'
}

/** Where an admin can move players, in one mode or another. */
export const TEAMS: readonly TeamInfo[] = [
  { id: 'hgrunt', name: 'Soldiers' },
  { id: 'scientist', name: 'Scientists' },
  { id: 'blue', name: 'Blue team' },
  { id: 'red', name: 'Red team' },
  { id: 'SPEC', name: 'Spectators' }
]

/** Where an admin can move the players of a server running `mode`. */
export const teamsFor = (mode: HldmMode): readonly TeamInfo[] =>
  TEAMS.filter(team => team.id === 'SPEC' || TEAM_IDS[mode]?.includes(team.id))

/** The values each limit walks through. 0 is no limit. */
export const limitSteps: Readonly<Record<HldmLimit, readonly number[]>> = {
  frags: [0, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200],
  minutes: [0, 5, 10, 15, 20, 25, 30, 45, 60]
}

export const LIMIT_LABELS: Readonly<Record<HldmLimit, string>> = { frags: 'Frag limit', minutes: 'Time limit' }

export const SWITCHES: readonly { rule: HldmSwitch; label: string; hint?: string }[] = [
  { rule: 'friendlyFire', label: 'Friendly fire', hint: 'Players can hurt their own team.' },
  { rule: 'weaponStay', label: 'Weapons stay', hint: 'A weapon stays where it lies when a player takes it.' },
  { rule: 'fallDamage', label: 'Realistic falls', hint: 'The longer the fall, the more it hurts.' },
  { rule: 'forceRespawn', label: 'Respawn at once', hint: 'Off, the dead come back when they press fire.' },
  { rule: 'flashlight', label: 'Flashlight' },
  { rule: 'footsteps', label: 'Footsteps' }
]

/** What wins a match in the modes where it isn't kills. */
const COUNTED: Readonly<Partial<Record<HldmMode, { label: string; one: string }>>> = {
  hllms: { label: 'Win limit', one: 'win' },
  hlctf: { label: 'Capture limit', one: 'capture' }
}

/** A limit's name in `mode`. */
export const limitLabel = (limit: HldmLimit, mode: HldmMode): string =>
  (limit === 'frags' && COUNTED[mode]?.label) || LIMIT_LABELS[limit]

/** "No limit", "1 frag", "20 frags", "10 wins", "3 captures", "15 min". */
export function formatLimit(limit: HldmLimit, value: number, mode: HldmMode): string {
  if (!value) return 'No limit'
  if (limit === 'minutes') return `${value} min`
  return `${value} ${COUNTED[mode]?.one ?? 'frag'}${value === 1 ? '' : 's'}`
}

/** The next value up or down from `current`, which may be between two of them, or `current` at either end. */
export function stepLimit(limit: HldmLimit, current: number, direction: 1 | -1): number {
  const values = limitSteps[limit]
  const next = direction > 0 ? values.find(value => value > current) : values.findLast(value => value < current)
  return next ?? current
}

/** Rules a mode's own plugin leaves nothing of, and why. */
const UNUSED: Readonly<Partial<Record<HldmMode, Partial<Record<keyof HldmRules, string>>>>> = {
  hlinstagib: {
    weaponStay: 'Instagib has no weapons to take.',
    fallDamage: 'No fall hurts in Instagib.'
  },
  hllms: {
    weaponStay: 'Last Man Standing has no weapons to take.',
    forceRespawn: 'The dead come back with the next round.'
  }
}

/** Why a rule means nothing in `mode`, if it doesn't: without teams everyone is fair game. */
export const ruleUnused = (rule: keyof HldmRules, mode: HldmMode): string | undefined =>
  rule === 'friendlyFire' && !TEAM_IDS[mode] ? 'This mode has no teams.' : UNUSED[mode]?.[rule]

/**
 * The rules as console lines. The limits go in the server's info as well, which every player's game gets: Half-Life's
 * own engine puts them there itself, Xash3D doesn't. Our HUD shows the time left and what it takes to win from them.
 * The game would end Capture the Flag by a team's points, so there it gets no such limit (pluginCvars). `serverinfo` sets
 * the variable of that name too, so the line that tells the HUD takes the limit from the game again at once.
 */
export const ruleCvars = (rules: HldmRules, mode: HldmMode): string[] => [
  ...(Object.keys(RULE_CVARS) as (keyof HldmRules)[])
    .filter(rule => rule !== 'frags' || mode !== 'hlctf')
    .map(rule => `${RULE_CVARS[rule]} ${Number(rules[rule])}`),
  ...(Object.keys(limitSteps) as HldmLimit[]).map(limit => {
    const told = `serverinfo ${RULE_CVARS[limit]} ${rules[limit]}`
    return limit === 'frags' && mode === 'hlctf' ? `${told}; ${RULE_CVARS.frags} 0` : told
  })
]

/** The rules a mode's own plugin keeps, as console lines. It knows them only once it runs, so they are in amxx.cfg. */
export const pluginCvars = (rules: HldmRules, mode: HldmMode): string[] =>
  mode === 'hlctf' ? [`nostalgia_capture_limit ${rules.frags}`] : []
