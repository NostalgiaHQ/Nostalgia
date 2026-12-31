// The values of an OpenArena server's limits that its Rules section walks through, and their words. Pure, so pages may
// import it.
import { formatMinutes, stepThrough } from '../limits.ts'
import type { OpenArenaMode } from './modes.ts'
import type { Limits } from './settings.ts'

export type LimitMode = OpenArenaMode

/** The values each limit walks through. 0 is no limit. */
export const limitSteps: Readonly<Record<keyof Limits, readonly number[]>> = {
  frags: [0, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200],
  minutes: [0, 5, 10, 15, 20, 25, 30, 45, 60],
  captures: [0, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20],
  rounds: [0, 3, 5, 6, 8, 10, 12, 15, 20, 30]
}

/** Each limit's name in the Rules section. */
export const LIMIT_LABELS: Readonly<Record<keyof Limits, string>> = {
  frags: 'Frag limit',
  minutes: 'Time limit',
  captures: 'Capture limit',
  rounds: 'Rounds to win'
}

const UNITS: Readonly<Record<Exclude<keyof Limits, 'minutes'>, readonly [one: string, many: string]>> = {
  frags: ['frag', 'frags'],
  captures: ['capture', 'captures'],
  rounds: ['round', 'rounds']
}

/** "No limit", "1 frag", "20 frags", "15 min". */
export function formatLimit(limit: keyof Limits, value: number): string {
  if (limit === 'minutes') return formatMinutes(value)
  if (!value) return 'No limit'
  const [one, many] = UNITS[limit]
  return `${value} ${value === 1 ? one : many}`
}

/** The next value up or down from `current`, which may be between two of them, or `current` at either end. */
export const stepLimit = (limit: keyof Limits, current: number, direction: 1 | -1): number =>
  stepThrough(limitSteps[limit], current, direction)

/** Why a limit means nothing in `mode`, if it doesn't. */
export function limitUnused(limit: keyof Limits, mode: OpenArenaMode): string | undefined {
  if (limit === 'frags' && mode === 'oactf') return 'Capture the Flag ends by captures or time.'
  if (limit === 'frags' && mode === 'oaelim') return 'Elimination ends by rounds or time.'
  if (limit === 'captures' && mode !== 'oactf') return 'Only Capture the Flag counts captures.'
  if (limit === 'rounds' && mode !== 'oaelim') return 'Only Elimination has rounds.'
  return undefined
}
