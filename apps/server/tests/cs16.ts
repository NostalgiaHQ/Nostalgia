// For the tests of Counter-Strike's own parts: Nostalgia Server's settings and snapshots are any game's, and these give
// back Counter-Strike's, or fail.
import assert from 'node:assert/strict'
import type { Cs16Settings } from '../src/games/cs16/settings.ts'
import { validate as validateAny } from '../src/main/config.ts'

/** Settings or a snapshot, which must be Counter-Strike's. */
export function cs16<T extends { game: string }>(value: T): Extract<T, { game: 'cs16' }> {
  assert.equal(value.game, 'cs16')
  return value as Extract<T, { game: 'cs16' }>
}

/** Nostalgia Server's check of settings that are Counter-Strike's. */
export const validate = (input: unknown, pack: string | null = null): Cs16Settings => cs16(validateAny(input, pack))
