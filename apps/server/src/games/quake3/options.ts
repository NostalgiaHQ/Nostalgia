// The values of a Quake III Arena server's limits that its Rules section walks through, and their words. Pure, so
// pages may import it.
import type { Quake3Mode } from './modes.ts'
import type { Limits } from './settings.ts'

/** The values each limit walks through. 0 is no limit. */
export const limitSteps: Readonly<Record<keyof Limits, readonly number[]>> = {
  frags: [0, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200],
  minutes: [0, 5, 10, 15, 20, 25, 30, 45, 60],
  captures: [0, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20]
}

/** Each limit's name in the Rules section. */
export const LIMIT_LABELS: Readonly<Record<keyof Limits, string>> = {
  frags: 'Frag limit',
  minutes: 'Time limit',
  captures: 'Capture limit'
}

const UNITS: Readonly<Record<keyof Limits, readonly [one: string, many: string]>> = {
  frags: ['frag', 'frags'],
  minutes: ['min', 'min'],
  captures: ['capture', 'captures']
}

/** "No limit", "1 frag", "20 frags", "15 min". */
export function formatLimit(limit: keyof Limits, value: number): string {
  if (!value) return 'No limit'
  const [one, many] = UNITS[limit]
  return `${value} ${value === 1 ? one : many}`
}

/** The next value up or down from `current`, which may be between two of them, or `current` at either end. */
export function stepLimit(limit: keyof Limits, current: number, direction: 1 | -1): number {
  const values = limitSteps[limit]
  const next = direction > 0 ? values.find(value => value > current) : values.findLast(value => value < current)
  return next ?? current
}

/** Why a limit means nothing in `mode`, if it doesn't: only Capture the Flag counts captures. */
export const limitUnused = (limit: keyof Limits, mode: Quake3Mode): string | undefined =>
  limit === 'captures' && mode !== 'q3ctf' ? 'Only Capture the Flag counts captures.' : undefined
