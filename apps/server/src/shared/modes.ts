// The modes Nostalgia's servers run, of every game. Shared by the main process, which reports a server's mode to
// The site, and the pages, which show and set it. What a mode means to its game is in that game's folder
// (games/<id>/modes.ts); shared/games.ts asks the game for a server's mode (modeOf).

/**
 * Each game's modes, by the ids the site's list knows them by (`GAME_MODES`, `QUAKE3_MODES`, `HLDM_MODES`, `DOD_MODES`,
 * `ET_MODES` and `OPENARENA_MODES` in packages/protocol).
 * Released servers send them, so an id is never renamed; a new mode goes at the end of its game's, there first.
 */
export const CS16_MODES = ['classic', 'zombie', 'war3', 'csdm', 'gungame', 'td'] as const
export const QUAKE3_MODES = ['q3ffa', 'q3tdm', 'q3duel', 'q3ctf'] as const
export const HLDM_MODES = ['hlffa', 'hltdm', 'hlinstagib', 'hllms', 'hlctf'] as const
export const DOD_MODES = ['dodobj', 'dodtdm', 'dodsnipers', 'dodrealism'] as const
export const ET_MODES = ['etobj'] as const
export const OPENARENA_MODES = ['oaffa', 'oaduel', 'oatdm', 'oactf', 'oaelim'] as const

/** Every mode a server can run. */
export const GAME_MODES = [
  ...CS16_MODES,
  ...QUAKE3_MODES,
  ...HLDM_MODES,
  ...DOD_MODES,
  ...ET_MODES,
  ...OPENARENA_MODES
] as const
export type GameMode = (typeof GAME_MODES)[number]
/** Each mode's name, as the page shows it. */
export const MODE_NAMES: Readonly<Record<GameMode, string>> = {
  classic: 'Classic',
  zombie: 'Zombie Plague',
  war3: 'War3FT',
  csdm: 'CSDM',
  gungame: 'GunGame',
  td: 'Tower Defence',
  q3ffa: 'Free for All',
  q3tdm: 'Team Deathmatch',
  q3duel: 'Tournament',
  q3ctf: 'Capture the Flag',
  hlffa: 'Deathmatch',
  hltdm: 'Team Deathmatch',
  hlinstagib: 'Instagib',
  hllms: 'Last Man Standing',
  hlctf: 'Capture the Flag',
  dodobj: 'Objectives',
  dodtdm: 'Team Deathmatch',
  dodsnipers: 'Snipers Only',
  dodrealism: 'Realism',
  etobj: 'Objective',
  oaffa: 'Free for All',
  oaduel: 'Tournament',
  oatdm: 'Team Deathmatch',
  oactf: 'Capture the Flag',
  oaelim: 'Elimination'
}

export const isGameMode = (value: unknown): value is GameMode => GAME_MODES.includes(value as GameMode)
