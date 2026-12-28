// Half-Life Deathmatch's maps: the ones the game comes with. Pure, so pages may import it.
import type { PoolEntry } from '../../shared/types.ts'
import type { MapGroup } from '../game.ts'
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

/** Every map a Half-Life Deathmatch server can be saved with. Every mode plays them all. */
export const ALL_MAPS: readonly string[] = [...CLASSIC_MAPS, ...ANNIVERSARY_MAPS]

/** `maps` in the groups the map selectors show, each map in one. Empty groups are left out. */
export const mapGroups = (maps: readonly string[]): MapGroup[] =>
  [
    { label: 'Half-Life', maps: maps.filter(map => CLASSIC_MAPS.includes(map)) },
    { label: '25th anniversary', maps: maps.filter(map => ANNIVERSARY_MAPS.includes(map)) }
  ].filter(group => group.maps.length > 0)

/** Minutes a map plays in a rotation the app makes. */
const MINUTES = 20

/** A new server's map and rotation: the first three maps, starting on the first. */
export function startingMaps(): Pick<HldmSettings, 'map' | 'pool'> {
  const pool: PoolEntry[] = CLASSIC_MAPS.slice(0, 3).map(map => ({ map, minutes: MINUTES }))
  return { map: pool[0]?.map ?? 'crossfire', pool }
}
