// OpenArena's modes: the game types its server starts in. Pure, so pages may import it.
import type { GameMode } from '../../shared/modes.ts'
import type { DeskTeam } from '../idtech3/desk.ts'

/** Each mode's `g_gametype`. The server reads it as it starts, so a mode change takes a restart. */
export const GAME_TYPES = { oaffa: 0, oaduel: 1, oatdm: 3, oactf: 4, oaelim: 8 } as const
export type OpenArenaMode = keyof typeof GAME_TYPES

export const isOpenArenaMode = (value: unknown): value is OpenArenaMode =>
  typeof value === 'string' && Object.hasOwn(GAME_TYPES, value)

/** `mode` as one of OpenArena's. Another game's mode is refused. */
export function openArenaMode(mode: GameMode): OpenArenaMode {
  if (!isOpenArenaMode(mode)) throw Error("Choose one of OpenArena's modes.")
  return mode
}

/** The mode has a red and a blue team. */
export const hasTeams = (mode: OpenArenaMode): boolean => mode !== 'oaffa' && mode !== 'oaduel'

const WATCH: DeskTeam = { id: 'SPEC', name: 'Spectators', command: 'spectator' }
/** In Tournament the game itself brings in who is next, so an admin only sends a player to the end of the line. */
export function teamsFor(mode: OpenArenaMode): readonly DeskTeam[] {
  if (mode === 'oaduel') return [WATCH]
  if (mode === 'oaffa') return [{ id: 'FREE', name: 'Match', command: 'free' }, WATCH]
  return [{ id: 'red', name: 'Red team', command: 'red' }, { id: 'blue', name: 'Blue team', command: 'blue' }, WATCH]
}
