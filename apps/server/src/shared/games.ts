// The games Nostalgia Server runs. Each has its own folder under src/games: what the pages show of it (game.ts), its own
// settings (settings.ts) and what the main process does for it (driver.ts, collected in main/games.ts). A new game is a
// folder there and a line in each collection.
import { cs16 } from '../games/cs16/game.ts'
import type { Cs16Mode } from '../games/cs16/modes.ts'
import type { Cs16Settings, Cs16View } from '../games/cs16/settings.ts'
import { dod } from '../games/dod/game.ts'
import type { DodMode } from '../games/dod/modes.ts'
import type { DodSettings, DodView } from '../games/dod/settings.ts'
import { et } from '../games/et/game.ts'
import type { EtMode } from '../games/et/modes.ts'
import type { EtSettings, EtView } from '../games/et/settings.ts'
import type { Game as AnyGame, ModeInfo, Section } from '../games/game.ts'
import { hldm } from '../games/hldm/game.ts'
import type { HldmMode } from '../games/hldm/modes.ts'
import type { HldmSettings, HldmView } from '../games/hldm/settings.ts'
import { openarena } from '../games/openarena/game.ts'
import type { OpenArenaMode } from '../games/openarena/modes.ts'
import type { OpenArenaSettings, OpenArenaView } from '../games/openarena/settings.ts'
import { quake3 } from '../games/quake3/game.ts'
import type { Quake3Mode } from '../games/quake3/modes.ts'
import type { Quake3Settings, Quake3View } from '../games/quake3/settings.ts'
import { GAME_MODES, type GameMode } from './modes.ts'

export type {
  FullGameInfo,
  GameDownloadInfo,
  GameFiles,
  Licence,
  MapGroup,
  ModeInfo,
  Picture,
  Section,
  TeamInfo
} from '../games/game.ts'

export const GAMES = { cs16, quake3, hldm, dod, et, openarena } as const satisfies Record<string, AnyGame>
export type GameId = keyof typeof GAMES
/** A server's settings: what every server has (CommonSettings) and its game's own, told apart by `game`. */
export type Settings = Cs16Settings | Quake3Settings | HldmSettings | DodSettings | EtSettings | OpenArenaSettings
/** The settings of a server running `Mode`: its game's. */
export type SettingsIn<Mode extends GameMode> = Mode extends Quake3Mode
  ? Quake3Settings
  : Mode extends HldmMode
    ? HldmSettings
    : Mode extends DodMode
      ? DodSettings
      : Mode extends EtMode
        ? EtSettings
        : Mode extends OpenArenaMode
          ? OpenArenaSettings
          : Mode extends Cs16Mode
            ? Cs16Settings
            : never
export type Game = AnyGame<GameId, Settings>
/** What a game's pages get beyond the common snapshot. */
export type GameView = Cs16View | Quake3View | HldmView | DodView | EtView | OpenArenaView
/**
 * A snapshot's game part: the server's game, its settings and its game's view of it. `game` is the settings' own,
 * named at the top so that code can tell one game's snapshot from another's.
 */
export type GameSnapshot =
  | ({ game: 'cs16'; settings: Cs16Settings } & Cs16View)
  | ({ game: 'quake3'; settings: Quake3Settings } & Quake3View)
  | ({ game: 'hldm'; settings: HldmSettings } & HldmView)
  | ({ game: 'dod'; settings: DodSettings } & DodView)
  | ({ game: 'et'; settings: EtSettings } & EtView)
  | ({ game: 'openarena'; settings: OpenArenaSettings } & OpenArenaView)
/** Saved with each server, so an id is never renamed. */
export const GAME_IDS = Object.keys(GAMES) as GameId[]

export const isGameId = (value: unknown): value is GameId => GAME_IDS.includes(value as GameId)

/** The game whose folder and download a game's own files are in: itself, unless another game's bring them too. */
export const filesOf = (id: GameId): GameId => {
  const shared = (GAMES[id] as Game).files.sharedWith
  return isGameId(shared) ? shared : id
}

const byMode = new Map(
  Object.values(GAMES as Record<GameId, Game>).flatMap(game =>
    game.modes.map(info => [info.id, { game, info }] as const)
  )
)

/** A mode's name, words and picture. Mode ids are unique across games. */
export function modeInfo(id: GameMode): ModeInfo {
  const found = byMode.get(id)
  if (!found) throw Error(`No game has the mode ${id}.`)
  return found.info
}

/** The game a mode belongs to. */
export function gameOfMode(id: GameMode): Game {
  const found = byMode.get(id)
  if (!found) throw Error(`No game has the mode ${id}.`)
  return found.game
}

/** Throws unless the licence of a game's download or patch, where it has one, is the one the host `accepted` (its id). */
export function requireLicence(id: GameId, accepted: unknown, kind: 'download' | 'patch' = 'download'): void {
  const { download, full } = (GAMES[id] as Game).files
  const licence = (kind === 'patch' ? full?.patch : download)?.licence
  if (licence && accepted !== licence.id) throw Error('Accept the licence of the files first.')
}

/** Every mode in the order the pages offer them. */
export const allModes = (): GameMode[] => GAME_MODES.filter(id => byMode.has(id))

/** The game these settings are for. */
export const gameOf = (settings: Pick<Settings, 'game'>): Game => GAMES[settings.game] as Game

/** The mode a server with these settings runs, as its game reads it. */
export const modeOf = (settings: Settings): GameMode => gameOf(settings).modeOf(settings)

/** The sections a server with these settings has: its game's, but for those its mode has no use for. */
export function sectionsOf(settings: Settings): Section[] {
  const { without = [] } = modeInfo(modeOf(settings))
  return gameOf(settings).sections.filter(section => !without.includes(section))
}

/** The settings running `mode`, which must be one of their game's: a server keeps its game. */
export function withMode(settings: Settings, mode: GameMode): Settings {
  const game = gameOf(settings)
  if (gameOfMode(mode).id !== game.id) throw Error(`Choose one of ${game.name}'s modes.`)
  return game.withMode(settings, mode)
}
