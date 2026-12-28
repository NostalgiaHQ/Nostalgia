// Half-Life Deathmatch's maps: the ones the game comes with. Pure, so pages may import it.
import type { PoolEntry } from '../../shared/types.ts'
import type { MapGroup } from '../game.ts'
import type { HldmMode } from './modes.ts'
import type { HldmSettings } from './settings.ts'

/** The maps the game has had since its first years, the most played first. */
export const CLASSIC_MAPS: readonly string[] = [
  'crossfire',
  'stalkyard',
  'boot_camp',
  'bounce',
  'datacore',
  'frenzy',
  'gasworks',
  'lambda_bunker',
  'rapidcore',
  'snark_pit',
  'subtransit',
  'undertow'
]

/** The maps its 25th anniversary update added, which an older copy of the game lacks. */
export const ANNIVERSARY_MAPS: readonly string[] = [
  'contamination',
  'disposal',
  'doublecross',
  'pool_party',
  'rocket_frenzy',
  'rustmill',
  'xen_dm'
]

/** Every map a Half-Life Deathmatch server can be saved with. */
export const ALL_MAPS: readonly string[] = [...CLASSIC_MAPS, ...ANNIVERSARY_MAPS]

/** The maps with places for flags (native/ctf/places), the most played first. */
export const FLAG_MAPS: readonly string[] = ['boot_camp', 'stalkyard', 'datacore']

/** The maps a server running `mode` offers. */
export const mapsFor = (mode: HldmMode): readonly string[] => (mode === 'hlctf' ? FLAG_MAPS : ALL_MAPS)

/** `maps` in the groups the map selectors show, each map in one. Empty groups are left out. */
export const mapGroups = (maps: readonly string[]): MapGroup[] =>
  [
    { label: 'Half-Life', maps: maps.filter(map => CLASSIC_MAPS.includes(map)) },
    { label: '25th anniversary', maps: maps.filter(map => ANNIVERSARY_MAPS.includes(map)) }
  ].filter(group => group.maps.length > 0)

/** Minutes a map plays in a rotation the app makes. */
const MINUTES = 20

/** A new server's map and rotation in `mode`: its first three maps, starting on the first. */
export function startingMaps(mode: HldmMode): Pick<HldmSettings, 'map' | 'pool'> {
  const pool: PoolEntry[] = mapsFor(mode)
    .slice(0, 3)
    .map(map => ({ map, minutes: MINUTES }))
  return { map: pool[0]?.map ?? 'crossfire', pool }
}

/**
 * The settings with a map and rotation their mode offers, as after the mode changes: a map it doesn't offer gives way
 * to the mode's first map, and the rotation loses the maps it doesn't offer. A rotation left with fewer than two maps
 * takes the mode's first ones, so it keeps rotating.
 */
export function fitMaps<T extends Pick<HldmSettings, 'mode' | 'map' | 'pool' | 'rotate'>>(settings: T): T {
  const offered = mapsFor(settings.mode)
  const start = startingMaps(settings.mode)
  const kept = settings.pool.filter(entry => offered.includes(entry.map))
  const pool =
    settings.rotate && kept.length < 2
      ? [...kept, ...start.pool.filter(entry => !kept.some(other => other.map === entry.map))]
      : kept
  return { ...settings, map: offered.includes(settings.map) ? settings.map : start.map, pool }
}
