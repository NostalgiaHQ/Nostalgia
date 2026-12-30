// What the Chat section shows, worked out apart from the page.
import type { ChatMessage, ChatTeam, ServerStatus } from '../shared/types.ts'

/** Each team, as the mark on a message only that team could read. */
export const TEAM_NAMES: Readonly<Record<ChatTeam, string>> = {
  T: 'T team',
  CT: 'CT team',
  hgrunt: 'Soldiers',
  scientist: 'Scientists',
  blue: 'Blue team',
  red: 'Red team',
  Allies: 'Allies',
  Axis: 'Axis',
  SPEC: 'Spectators',
  own: 'Team'
}

/** The players' messages after the last one the host has seen, by its number. The server's own are no news to them. */
export const unread = (messages: readonly ChatMessage[], seen: number): number =>
  messages.filter(({ id, from }) => id > seen && from === 'player').length

/**
 * The last message seen, once the page has read the chat anew. A server's messages are numbered from 1 each time
 * Nostalgia Server starts: a chat that ends before the last one seen is another run's, with everything in it new.
 */
export const stillSeen = (messages: readonly ChatMessage[], seen: number): number =>
  messages.length && messages.at(-1)!.id < seen ? 0 : seen

/** The words in place of the messages while there are none. */
export const emptyText = (status: ServerStatus): string =>
  status === 'Online'
    ? 'Nobody has written anything on this map.'
    : 'What players write in the game appears here while the server is online.'
