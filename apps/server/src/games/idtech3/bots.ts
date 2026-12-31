// The bots of Quake III Arena and of games on its code, which come with the game's files. The game can fill a server by
// itself (bot_minplayers), but slowly and by the team, so Nostalgia Server does it: it knows who is on from the game's
// lines (chat.ts) and says on the console who joins and who leaves, by the settings the other games' bots have.
import { botCount, type BotSettings, fillLimit } from '../bots.ts'
import type { ChatNotes, Client } from './chat.ts'

/** Two play in a tournament and the rest wait in line, where a bot would only stand before a person. */
export const DUELISTS = 2

/** The most players bots fill a server to. */
export const mostBots = (duel: boolean, slots: number): number =>
  duel ? Math.min(DUELISTS, fillLimit(slots)) : fillLimit(slots)

/** What a running server remembers of its bots. */
export type BotNotes = ChatNotes & {
  /** How many players an admin in the game had the bots fill to. The host's next change of the bots ends it. */
  asked?: number
}

/** A server the bots play on: `teams` says its mode has two sides, and `most` how many players bots fill it to. */
export type BotServer = { bots: BotSettings; slots: number; teams: boolean; most: number; notes: BotNotes }

/** Everyone on a server, by slot, those who joined last at the end. */
type Clients = ReadonlyMap<number, Client>

/** The console's lines that bring the bots of a server to `count`. */
export function botLines(
  clients: Clients,
  count: number,
  { teams, skill }: { teams: boolean; skill: number }
): string[] {
  const here = new Map(clients)
  const on = (side: Client['side']) => [...here.values()].filter(client => client.side === side).length
  const bots = () => [...here].filter(([, { bot }]) => bot)
  const lines: string[] = []
  let short = count - bots().length
  for (let slot = -1; short > 0; short--, slot--) {
    const side = teams ? (on('red') <= on('blue') ? 'red' : 'blue') : undefined
    // The game's skills run from 1 to 5.
    lines.push(`addbot random ${skill + 1}${side ? ` ${side}` : ''}`)
    here.set(slot, { name: '', bot: true, side })
  }
  for (; short < 0; short++) {
    // First whoever waits in line, then someone of the larger team, and of those who came last.
    const larger = on('red') === on('blue') ? undefined : on('red') > on('blue') ? 'red' : 'blue'
    const all = bots()
    const from =
      [
        all.filter(([, { side }]) => side === 'SPEC'),
        all.filter(([, { side }]) => larger && side === larger),
        all
      ].find(some => some.length) ?? []
    const last = from.at(-1)
    if (!last) break
    lines.push(`clientkick ${last[0]}`)
    here.delete(last[0])
  }
  return lines
}

/** What brings a running server's bots to what its settings, or an admin in the game, want of them now. */
export function fillBots({ bots, slots, teams, most, notes: { clients, asked } }: BotServer): string[] {
  const people = [...clients.values()].filter(({ bot }) => !bot).length
  const to = asked ?? (bots.enabled ? Math.min(bots.fill, most) : 0)
  return botLines(clients, botCount({ ...bots, enabled: true, fill: to }, people, slots), { teams, skill: bots.skill })
}

/**
 * What an admin in the game asks of the bots: one more, one less or none. As in Counter-Strike, it moves what the bots
 * fill to, and a person who joins still takes a bot's place. Throws when there is no place for another.
 */
export function askBots(server: BotServer, what: 'add' | 'remove' | 'kick'): string[] {
  const { notes, slots } = server
  if (what === 'add' && notes.clients.size >= fillLimit(slots))
    throw Error('The server is full: one place stays free for the next person.')
  notes.asked = what === 'kick' ? 0 : notes.clients.size + (what === 'add' ? 1 : -1)
  return fillBots(server)
}
