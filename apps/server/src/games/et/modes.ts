// Wolfenstein: Enemy Territory's modes: the game type its server starts in. Pure, so pages may import it.
import type { DeskTeam } from '../idtech3/desk.ts'

/** Each mode's `g_gametype`. The server reads it as it starts, so a mode change takes a restart. */
export const GAME_TYPES = { etobj: 2 } as const
export type EtMode = keyof typeof GAME_TYPES

export const isEtMode = (value: unknown): value is EtMode =>
  typeof value === 'string' && Object.hasOwn(GAME_TYPES, value)

/** `mode` as one of Enemy Territory's. Another game's mode is refused. */
export function etMode(mode: string): EtMode {
  if (!isEtMode(mode)) throw Error("Choose one of Enemy Territory's modes.")
  return mode
}

/** Where a host can move players, with the word the game's `forceteam` has for each. */
export const TEAMS: readonly DeskTeam[] = [
  { id: 'Axis', name: 'Axis', proper: true, command: 'axis' },
  { id: 'Allies', name: 'Allies', proper: true, command: 'allies' },
  { id: 'SPEC', name: 'Spectators', command: 'spectator' }
]
