// The rotation of a game without a plugin for it: Nostalgia Server tells the players the next map half a minute ahead,
// then changes to it.
import type { CommonSettings } from '../shared/types.ts'
import type { GameRun, RunTools } from './driver.ts'

/** How long before a rotation's map change the players are told, in milliseconds. */
export const WARNING = 30_000

/** The part of a game's notes on a run that this keeps: the map change players were told of, so they are told once. */
export type Announced = { announced?: string }

/** The next map, when the server is to change to it (milliseconds), and how many players are on it now. */
export type Due = { next: string; until: number; players: number }

/** Called after each of the server's answers. `check` throws what keeps the server from running a map. */
export function announceThenChange(
  run: GameRun<CommonSettings, Announced>,
  { next, until, players }: Due,
  check: (map: string) => void,
  tools: RunTools,
  now = Date.now()
): void {
  const { notes } = run
  const change = `${next} ${until}`
  try {
    if (now >= until) {
      notes.announced = undefined
      tools.changeMap(next)
    } else if (until - now <= WARNING && players > 0 && notes.announced !== change) {
      check(next)
      notes.announced = change
      run.link?.send(`say Next map: ${next}, in ${Math.ceil((until - now) / 1000)} seconds.`)
    }
  } catch (error) {
    tools.log(error instanceof Error ? error.message : String(error), 'error')
    // The map that can't be changed to gets its time again, so the log isn't filled with the same failure.
    run.mapSince = now
  }
}
