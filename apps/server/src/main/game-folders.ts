// Where the desktop app's servers read each game's own files: Counter-Strike's from the folder its host chose, which
// this remembers for every server, and any other game's from a folder of the app's own. Half-Life's are in Counter-Strike's
// folder (filesOf).
import fs from 'node:fs'
import path from 'node:path'
import { filesOf, GAME_IDS, type GameId } from '../shared/games.ts'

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
      return chosen.get(owner) ?? (owner === 'cs16' ? '' : path.join(data, owner))
    },
    keep: (game, folder) => keep(filesOf(game), folder)
  }
}
