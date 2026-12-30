// Quake III Arena's modes: the game types its server starts in. Pure, so pages may import it.
import type { GameMode } from '../../shared/modes.ts'
import type { TeamInfo } from '../game.ts'

/** Each mode's `g_gametype`. The server reads it as it starts, so a mode change takes a restart. */
export const GAME_TYPES = { q3ffa: 0, q3duel: 1, q3tdm: 3, q3ctf: 4 } as const
export type Quake3Mode = keyof typeof GAME_TYPES

export const isQuake3Mode = (value: unknown): value is Quake3Mode =>
  typeof value === 'string' && Object.hasOwn(GAME_TYPES, value)

/** `mode` as one of Quake III Arena's. Another game's mode is refused. */
export function quake3Mode(mode: GameMode): Quake3Mode {
  if (!isQuake3Mode(mode)) throw Error("Choose one of Quake III Arena's modes.")
  return mode
}

/** Where an admin can move a player, with the word the game's `forceteam` has for it. */
type Quake3Team = TeamInfo & { command: string }
const WATCH: Quake3Team = { id: 'SPEC', name: 'Spectators', command: 'spectator' }
const SIDES: readonly Quake3Team[] = [
  { id: 'red', name: 'Red team', command: 'red' },
  { id: 'blue', name: 'Blue team', command: 'blue' }
]
/** In Tournament the game itself brings in who is next, so an admin only sends a player to the end of the line. */
export const teamsFor = (mode: Quake3Mode): readonly Quake3Team[] =>
  mode === 'q3duel'
    ? [WATCH]
    : mode === 'q3ffa'
      ? [{ id: 'FREE', name: 'Match', command: 'free' }, WATCH]
      : [...SIDES, WATCH]
