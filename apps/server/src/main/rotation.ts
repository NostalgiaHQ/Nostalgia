// Where a server is in its map rotation. Apart from server.ts, which loads every game: a game's own files read this too.
import type { Settings } from '../shared/types.ts'

/** The map after `current`, which began at `started`, and when it is due. Nothing without a rotation. */
export function schedule(
  { rotate, pool }: Pick<Settings, 'rotate' | 'pool'>,
  current: string,
  started: number
): { next?: string; until?: number } {
  if (!rotate) return {}
  const index = pool.findIndex(item => item.map === current)
  // A manually selected guest map runs for 20 minutes, then rejoins the pool.
  const minutes = pool[index]?.minutes ?? 20
  return { next: pool[(index + 1) % pool.length]?.map, until: started + minutes * 60000 }
}
