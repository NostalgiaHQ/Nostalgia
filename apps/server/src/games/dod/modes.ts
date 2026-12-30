// Day of Defeat's modes. Pure, so pages may import it.
import { DOD_MODES, type GameMode } from '../../shared/modes.ts'

export type DodMode = (typeof DOD_MODES)[number]

export const isDodMode = (value: unknown): value is DodMode => DOD_MODES.some(mode => mode === value)

/** `mode` as one of Day of Defeat's. Another game's mode is refused. */
export function dodMode(mode: GameMode): DodMode {
  if (!isDodMode(mode)) throw Error("Choose one of Day of Defeat's modes.")
  return mode
}
