// Who is on an id Tech 3 game's server, as its page shows them. The game doesn't say how long anyone has played
// (query.ts), so Nostalgia Server counts from when it first saw them.
import type { Player } from '../../shared/types.ts'

/** The part of a game's notes on a run that this keeps: when each player now on the server was first seen, by name. */
export type Seen = { seen: Map<string, number> }

/** `players` with the time since each was first seen. Those who left are forgotten. */
export function sinceSeen(notes: Seen, players: readonly Player[], now: number): Player[] {
  const seen = new Map<string, number>()
  const roster = players.map(player => {
    const since = notes.seen.get(player.name) ?? now
    seen.set(player.name, since)
    return { ...player, seconds: Math.floor((now - since) / 1000) }
  })
  notes.seen = seen
  return roster
}
