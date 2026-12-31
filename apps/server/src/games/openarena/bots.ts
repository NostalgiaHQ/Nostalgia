// OpenArena's own bots, which come with the game's files, as the server's settings and an admin want them. Who joins and
// who leaves is every such game's: idtech3/bots.ts.
import { type BotSettings, defaultBots } from '../bots.ts'
import type { GameRun } from '../driver.ts'
import { askBots, type BotNotes, type BotServer, DUELISTS, fillBots, mostBots } from '../idtech3/bots.ts'
import { hasTeams, type OpenArenaMode } from './modes.ts'
import type { OpenArenaSettings } from './settings.ts'

type Run = Pick<GameRun<OpenArenaSettings, BotNotes>, 'settings' | 'notes'>

/** The most players bots fill a server of this mode to. */
export const botLimit = (mode: OpenArenaMode, slots: number): number => mostBots(mode === 'oaduel', slots)

/** A new server's bots. */
export const startingBots = (mode: OpenArenaMode): BotSettings => {
  const bots = defaultBots()
  return mode === 'oaduel' ? { ...bots, fill: DUELISTS } : bots
}

const serverOf = ({ settings: { bots, mode, slots }, notes }: Run): BotServer => ({
  bots,
  slots,
  teams: hasTeams(mode),
  most: botLimit(mode, slots),
  notes
})

export const fill = (run: Run): string[] => fillBots(serverOf(run))
export const ask = (run: Run, what: 'add' | 'remove' | 'kick'): string[] => askBots(serverOf(run), what)
