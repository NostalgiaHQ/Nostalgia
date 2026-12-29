// Half-Life Deathmatch's modes. Pure, so pages may import it.
import type { GameMode } from '../../shared/modes.ts'
import type { HldmRules } from './settings.ts'

/** Each mode's `mp_teamplay`. The game reads it as a map starts, so a mode change takes a restart. */
export const TEAMPLAY = { hlffa: 0, hltdm: 1, hlinstagib: 0, hllms: 0, hlctf: 1 } as const
export type HldmMode = keyof typeof TEAMPLAY

/**
 * The two teams of a mode that has them, by the names the game knows them under (`mp_teamlist`). It takes a team's name
 * for its players' model too. Capture the Flag's are no model of the game's: our client draws its suit for them, in the
 * team's colour (apps/web's halflife/suits.ts), and other clients the plain suit.
 */
export const TEAM_IDS: Readonly<Partial<Record<HldmMode, readonly [string, string]>>> = {
  hltdm: ['hgrunt', 'scientist'],
  hlctf: ['blue', 'red']
}

/** The plugin that makes a mode, for those the game's own rules don't. A host doesn't switch it: the mode brings it. */
export const MODE_PLUGINS: Readonly<Partial<Record<HldmMode, string>>> = {
  hlinstagib: 'nostalgia_instagib',
  hllms: 'nostalgia_lastman',
  hlctf: 'nostalgia_ctf'
}

type Limits = Pick<HldmRules, 'frags' | 'minutes'>

/**
 * The limits a new server of each mode has. `frags` is what a match is won by: in Last Man Standing the
 * rounds a player wins, in Capture the Flag a team's captures, and kills in the others.
 */
export const LIMITS: Readonly<Record<HldmMode, Limits>> = {
  hlffa: { frags: 30, minutes: 15 },
  hltdm: { frags: 75, minutes: 20 },
  hlinstagib: { frags: 50, minutes: 15 },
  hllms: { frags: 10, minutes: 30 },
  hlctf: { frags: 10, minutes: 20 }
}

/** `rules` for a server that goes from one mode to another: a limit the host left as it came is the new mode's. */
export function rulesFor(rules: HldmRules, from: HldmMode, to: HldmMode): HldmRules {
  const next = { ...rules }
  for (const limit of ['frags', 'minutes'] as const)
    if (rules[limit] === LIMITS[from][limit]) next[limit] = LIMITS[to][limit]
  return next
}

export const isHldmMode = (value: unknown): value is HldmMode =>
  typeof value === 'string' && Object.hasOwn(TEAMPLAY, value)

/** `mode` as one of Half-Life Deathmatch's. Another game's mode is refused. */
export function hldmMode(mode: GameMode): HldmMode {
  if (!isHldmMode(mode)) throw Error("Choose one of Half-Life Deathmatch's modes.")
  return mode
}
