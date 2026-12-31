// How a player of an id Tech 3 game is known again, for a role or a ban: by the secret their browser keeps for this
// server, or by the key the game's engine makes for itself. Only a hash of either is kept.
import { type Entry, sha256 } from '../admin-entries.ts'

/** What an entry of the admins file has of whom it is for. */
export type PlayerKey = Pick<Entry, 'match' | 'value'>

/** A browser's secret for this server (apps/web/lib/game/adminKey.ts), and the key the engine makes for itself. */
const BROWSER_KEY = /^[A-Za-z0-9_-]{22}$/
const GAME_KEY = /^[0-9A-F]{32}$/i

/** They play in a browser, on our page. */
export const isBrowserKey = (browser: string): boolean => BROWSER_KEY.test(browser)

/** The key of someone whose browser and whose game sent these, or null for a game that gives none. */
export function playerKey(browser: string, game: string): PlayerKey | null {
  if (isBrowserKey(browser)) return { match: 'key', value: sha256(browser) }
  return GAME_KEY.test(game) ? { match: 'id', value: sha256(game.toUpperCase()) } : null
}

/**
 * Whom a ban on this player is for. A name, here without its colours, is only for games that give no key: anyone may
 * take a name.
 */
export const bannedAs = (key: PlayerKey | null, name: string): PlayerKey =>
  key ?? { match: 'name', value: name.toLowerCase() }
