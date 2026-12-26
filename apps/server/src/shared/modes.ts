// The modes Frag16's servers run, of every game. Shared by the main process, which reports a server's mode to
// frag16.com, and the pages, which show and set it. What a mode means to its game is in that game's folder
// (games/<id>/modes.ts); shared/games.ts asks the game for a server's mode (modeOf).

/**
 * The game modes frag16.com lists, by the ids it knows them by (`GAME_MODES` in packages/protocol). Released servers
 * send them, so an id is never renamed; a new mode goes at the end, there first.
 */
export const LISTED_MODES = ['classic', 'zombie', 'war3', 'csdm', 'gungame'] as const
export type ListedMode = (typeof LISTED_MODES)[number]

/**
 * Every mode a server can run: those frag16.com lists, then Quake III Arena's, which it doesn't know. A server of a
 * game it doesn't list stays off its list (the driver's `unlisted`).
 */
export const GAME_MODES = [...LISTED_MODES, 'q3ffa', 'q3tdm', 'q3duel', 'q3ctf'] as const
export type GameMode = (typeof GAME_MODES)[number]
/** Each mode's name, as the page shows it. */
export const MODE_NAMES: Readonly<Record<GameMode, string>> = {
  classic: 'Classic',
  zombie: 'Zombie Plague',
  war3: 'War3FT',
  csdm: 'CSDM',
  gungame: 'GunGame',
  q3ffa: 'Free for All',
  q3tdm: 'Team Deathmatch',
  q3duel: 'Tournament',
  q3ctf: 'Capture the Flag'
}

export const isGameMode = (value: unknown): value is GameMode => GAME_MODES.includes(value as GameMode)
