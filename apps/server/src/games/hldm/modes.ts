// Half-Life Deathmatch's modes. Pure, so pages may import it.
import type { GameMode } from '../../shared/modes.ts'

/** Each mode's `mp_teamplay`. The game reads it as a map starts, so a mode change takes a restart. */
export const TEAMPLAY = { hlffa: 0, hltdm: 1, hlinstagib: 0 } as const
export type HldmMode = keyof typeof TEAMPLAY

/** The plugin that makes a mode, for those the game's own rules don't. A host doesn't switch it: the mode brings it. */
export const MODE_PLUGINS: Readonly<Partial<Record<HldmMode, string>>> = { hlinstagib: 'nostalgia_instagib' }

export const isHldmMode = (value: unknown): value is HldmMode =>
  typeof value === 'string' && Object.hasOwn(TEAMPLAY, value)

/** `mode` as one of Half-Life Deathmatch's. Another game's mode is refused. */
export function hldmMode(mode: GameMode): HldmMode {
  if (!isHldmMode(mode)) throw Error("Choose one of Half-Life Deathmatch's modes.")
  return mode
}
