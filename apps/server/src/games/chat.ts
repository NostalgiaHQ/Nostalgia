// A server's chat, as its game tells it (each game's driver) and its page shows it: what a game says of a line it
// printed, and the text rules every game shares.
import type { ChatMessage } from '../shared/types.ts'
import type { GameRun } from './driver.ts'
import type { CommonSettings } from '../shared/types.ts'

/** What was said, before the server numbers it. */
export type ChatLine = Omit<ChatMessage, 'id' | 'time'>

/** News of the chat: a message, or `map` as a map starts, which begins a new chat. */
export type ChatNews = ChatLine | 'map'

/** A game's part of the chat. Its driver holds it. */
export type GameChat<S extends CommonSettings = CommonSettings, N = unknown> = {
  /**
   * The console line that has the engine send its log to this port of this computer (main/game-log.ts). Only for a game
   * whose console doesn't say for certain who wrote a line: `heard` then gets the log's lines, not the console's.
   */
  logTo?(port: number): string
  /**
   * The server prints nothing when its console says something to everyone. The chat then shows what each `say` line sent
   * to it says, from the host or the game's own code (main/server.ts), and `heard` is not to report it.
   */
  silent?: true
  /** What a line says of the chat, if anything. Bots' messages are left out. */
  heard(run: GameRun<S, N>, line: string): ChatNews | undefined
  /** The console line that says this text to everyone on the server. It is one command, whatever the text holds. */
  say(run: GameRun<S, N>, text: string): string
}

/**
 * Text as a page may show it, on one line: without control characters, without the ones that turn the reading direction
 * or can't be seen, which could dress up a name as another, and without the engines' colour codes.
 */
export const plainText = (text: string): string =>
  text
    .replace(/\^\d/g, '')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
    // The joiner stays: emoji are made with it.
    .replace(/[\p{Cf}\uFFFD]/gu, character => (character === '\u200D' ? character : ''))
    .trim()

/**
 * Hides an invite code in a line. Players type it in the chat, as `/admin CODE`; the game takes the line before anyone
 * sees it, but not where plugins are off, and not with a slip of the finger.
 */
export const hideCodes = (line: string): string =>
  line.replace(/(\/\s*admin\s+)\S.*$/i, '$1•••').replace(/(\badmin\s+)[A-Z0-9]{3}-[A-Z0-9]{3}(?![A-Z0-9])/gi, '$1•••')
