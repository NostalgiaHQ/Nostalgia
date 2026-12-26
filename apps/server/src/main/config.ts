import fs from 'node:fs'
import os from 'node:os'
import type { Settings } from '../shared/types.ts'
import { type GameId, gameOfMode, GAMES, isGameId, type SettingsIn } from '../shared/games.ts'
import type { GameMode } from '../shared/modes.ts'
import { driverOf } from './games.ts'

/** A new server's settings, running `mode` on the first of the maps it offers. Its game is the mode's. */
export function defaults<Mode extends GameMode = 'classic'>(mode?: Mode): SettingsIn<Mode> {
  const chosen: GameMode = mode ?? 'classic'
  return driverOf(gameOfMode(chosen).id).defaults(chosen) as SettingsIn<Mode>
}

/**
 * Checks settings from disk or IPC (untrusted) and returns a clean copy, as their game checks them: with a map and
 * rotation its mode offers, so a mode change takes the server off the other mode's maps. `pack` is Nostalgia's map pack,
 * where this build has it.
 */
export function validate(input: unknown, pack: string | null = null): Settings {
  const data = (input ?? {}) as Record<string, unknown>
  // Profiles saved before Nostalgia Server had a choice of games run Counter-Strike.
  const game = data.game ?? GAMES.cs16.id
  if (!isGameId(game)) throw Error('Choose a game this version of Nostalgia Server runs.')
  return driverOf(game).validate(data, pack)
}

/** The game of the server whose settings `file` holds: Counter-Strike's where it holds none, or names no game. */
export function savedGame(file: string): GameId {
  try {
    const game = (JSON.parse(fs.readFileSync(file, 'utf8')) as { game?: unknown } | null)?.game
    return isGameId(game) ? game : GAMES.cs16.id
  } catch {
    return GAMES.cs16.id
  }
}

export function saveSettings(file: string, data: unknown, pack: string | null = null): Settings {
  const settings = validate(data, pack)
  fs.writeFileSync(file + '.tmp', JSON.stringify(settings, null, 2), { mode: 0o600 })
  fs.renameSync(file + '.tmp', file)
  return settings
}

/**
 * Saves settings to `file`, then, while a server runs from `root`, the files it reads on the next map. Those change only
 * once the save succeeds, so a save that fails leaves the server on the settings it had.
 */
export function saveAndRefresh(
  file: string,
  root: string,
  next: Settings,
  running: boolean,
  pack: string | null = null
): Settings {
  const saved = saveSettings(file, next, pack)
  if (running) driverOf(saved.game).refresh(root, saved)
  return saved
}

export function lanAddress(): string | undefined {
  return Object.values(os.networkInterfaces())
    .flat()
    .find(
      item =>
        item?.family === 'IPv4' && !item.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address)
    )?.address
}
