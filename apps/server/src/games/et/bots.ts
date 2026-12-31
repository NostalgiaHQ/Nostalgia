// Wolfenstein: Enemy Territory's bots: Nostalgia's own, built into the game's library. The game brings and sends them
// itself, evenly to both teams: it is only told how many there are to be, and how well they play. Nostalgia Server knows
// who is on from the game's lines (lines.ts) and works the number out by the settings the other games' bots have.
import { type BotSettings, botCount, defaultBots } from '../bots.ts'
import type { GameRun } from '../driver.ts'
import type { Roster } from './lines.ts'
import type { Variable } from './options.ts'
import type { EtSettings } from './settings.ts'

/** A new server's bots. The maps are large: six against six leaves nobody alone on one. */
export const startingBots = (): BotSettings => ({ ...defaultBots(), fill: 12 })

/** What a running server remembers of its bots: the lines that last told the game of them. */
export type BotNotes = Roster & { told?: readonly string[] }

/** The bots a server has beside `people`, as console variables. The game's skills run from 1 to 5. */
export const botVariables = ({ bots, slots }: Pick<EtSettings, 'bots' | 'slots'>, people: number): Variable[] => [
  ['bots_skill', String(bots.skill + 1)],
  ['bots_count', String(botCount(bots, people, slots))]
]

/**
 * What tells a running server of the bots its settings want of it now, or nothing when it knows. A new skill is for the
 * bots that join from then on.
 */
export function fill({ settings, notes }: Pick<GameRun<EtSettings, BotNotes>, 'settings' | 'notes'>): string[] {
  const people = [...notes.clients.values()].filter(({ bot }) => !bot).length
  const lines = botVariables(settings, people).map(([name, value]) => `set ${name} ${value}`)
  const news = lines.filter(line => !notes.told?.includes(line))
  notes.told = lines
  return news
}
