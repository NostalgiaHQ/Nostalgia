// Where servers read each game's own files. Every game has a folder of its own, so no download touches another game's
// files; only a game whose files come with another's (filesOf) reads that one's, as Half-Life does Counter-Strike's.
// In Docker they are in the volume. In the desktop app a GoldSrc game's is the folder its host chose, which this
// remembers for every server, and any other game's is in the app's own folder.
import fs from 'node:fs'
import path from 'node:path'
import { filesOf, GAME_IDS, type GameId } from '../shared/games.ts'
import { driverOf } from './games.ts'

/** A game's folder in Docker's volume `data`. Counter-Strike's is where a volume from before other games has it. */
export const volumeFolder = (data: string, game: GameId): string => {
  const owner = filesOf(game)
  return path.join(data, owner === 'cs16' ? 'game' : owner)
}

/** The games whose folder the desktop app's host chooses: Valve's, which the app has no SteamCMD to download. */
export const CHOSEN_GAMES: readonly GameId[] = GAME_IDS.filter(game => driverOf(game).mod)

/** The chosen folders, by game. */
export const FOLDERS_FILE = 'folders.json'

export type GameFolders = {
  /** The folder of a game's own files, or '' while its host has chosen none. */
  of(game: GameId): string
  /** Remembers the folder the host chose for a game. */
  keep(game: GameId, folder: string): void
}

const readJson = (file: string): Record<string, unknown> => {
  try {
    const data: unknown = JSON.parse(fs.readFileSync(file, 'utf8'))
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/**
 * The folders in `data`, the app's own folder. While Counter-Strike has none it takes the one the app's only server had,
 * from before the app ran several, or else `found`, if that folder is there.
 */
export function createGameFolders(data: string, found?: string): GameFolders {
  const file = path.join(data, FOLDERS_FILE)
  const saved = readJson(file)
  const chosen = new Map<GameId, string>(
    GAME_IDS.flatMap(game => {
      const folder = saved[game]
      return typeof folder === 'string' && folder ? [[game, folder] as const] : []
    })
  )
  const keep = (game: GameId, folder: string): void => {
    chosen.set(game, folder)
    fs.mkdirSync(data, { recursive: true })
    fs.writeFileSync(file + '.tmp', JSON.stringify(Object.fromEntries(chosen), null, 2) + '\n')
    fs.renameSync(file + '.tmp', file)
  }
  if (!chosen.has('cs16')) {
    const { folder } = readJson(path.join(data, 'server.json'))
    // Written down now: the server it comes from may be deleted.
    if (typeof folder === 'string' && folder) keep('cs16', folder)
    else if (found && fs.existsSync(found)) chosen.set('cs16', found)
  }
  return {
    of: game => {
      const owner = filesOf(game)
      return chosen.get(owner) ?? (CHOSEN_GAMES.includes(owner) ? '' : path.join(data, owner))
    },
    keep: (game, folder) => keep(filesOf(game), folder)
  }
}
