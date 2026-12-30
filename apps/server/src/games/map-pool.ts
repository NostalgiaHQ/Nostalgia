// A server's map and rotation as its mode allows them: a new server's, and a saved server's after its mode changed. Pure,
// so pages may import it. Which maps a mode offers is its game's to say (games/<id>/maps.ts).
import type { CommonSettings, PoolEntry } from '../shared/types.ts'

/** The map a server is on, and those it goes through. */
export type MapPool = Pick<CommonSettings, 'map' | 'pool'>

/** A new server's: the first three of the maps its mode offers, each for `minutes`, starting on the first. */
export function firstMaps(offered: readonly string[], minutes: number, fallback: string): MapPool {
  const pool: PoolEntry[] = offered.slice(0, 3).map(map => ({ map, minutes }))
  return { map: pool[0]?.map ?? fallback, pool }
}

/**
 * The settings with a map and rotation out of `offered`, as after the mode changes: a map it doesn't offer gives way to
 * the mode's first map, and the rotation loses the maps it doesn't offer. A rotation left with fewer than two maps takes
 * those of `start`, a new server's, so it keeps rotating.
 */
export function fitPool<T extends MapPool & Pick<CommonSettings, 'rotate'>>(
  settings: T,
  offered: readonly string[],
  start: MapPool
): T {
  const kept = settings.pool.filter(entry => offered.includes(entry.map))
  const pool =
    settings.rotate && kept.length < 2
      ? [...kept, ...start.pool.filter(entry => !kept.some(other => other.map === entry.map))]
      : kept
  return { ...settings, map: offered.includes(settings.map) ? settings.map : start.map, pool }
}
