// Wolfenstein: Enemy Territory's bots: Nostalgia's own, built into the game's library. The game brings and sends them
// itself, evenly to both teams: it is only told how many there are to be, and how well they play. Nostalgia Server knows
// who is on from the game's lines (lines.ts) and works the number out by the settings the other games' bots have.
import { type BotSettings, botCount, defaultBots, fillLimit } from '../bots.ts'
import type { GameRun } from '../driver.ts'
import type { Roster } from './lines.ts'
import type { Variable } from './options.ts'
import type { EtSettings } from './settings.ts'

/** A new server's bots. The maps are large: six against six leaves nobody alone on one. */
export const startingBots = (): BotSettings => ({ ...defaultBots(), fill: 12 })

/** What a running server remembers of its bots. */
export type BotNotes = Roster & {
  /** The lines that last told the game of them. */
  told?: readonly string[]
  /** How many players an admin in the game had the bots fill to. The host's next change of the bots ends it. */
  asked?: number
}
type Run = Pick<GameRun<EtSettings, BotNotes>, 'settings' | 'notes'>

/** The bots a server has beside `people`, as console variables. The game's skills run from 1 to 5. */
export const botVariables = ({ bots, slots }: Pick<EtSettings, 'bots' | 'slots'>, people: number): Variable[] => [
  ['bots_skill', String(bots.skill + 1)],
  ['bots_count', String(botCount(bots, people, slots))]
]

/**
 * What tells a running server of the bots its settings want of it now, or nothing when it knows. A new skill is for the
 * bots that join from then on.
 */
export function fill({ settings: { bots, slots }, notes }: Run): string[] {
  const people = [...notes.clients.values()].filter(({ bot }) => !bot).length
  const wanted = notes.asked === undefined ? bots : { ...bots, enabled: true, fill: notes.asked }
  const lines = botVariables({ bots: wanted, slots }, people).map(([name, value]) => `set ${name} ${value}`)
  const news = lines.filter(line => !notes.told?.includes(line))
  notes.told = lines
  return news
}

/**
 * What an admin in the game asks of the bots: one more, one less or none. As in the other games, it moves what the bots
 * fill to, and a person who joins still takes a bot's place. Throws when there is no place for another.
 */
export function ask(run: Run, what: 'add' | 'remove' | 'kick'): string[] {
  const { notes, settings } = run
  const { size } = notes.clients
  if (what === 'add' && size >= fillLimit(settings.slots))
    throw Error('The server is full: one place stays free for the next person.')
  notes.asked = what === 'kick' ? 0 : size + (what === 'add' ? 1 : -1)
  return fill(run)
}
