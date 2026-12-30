// Half-Life Deathmatch's maps: the ones the game comes with. Pure, so pages may import it.
import type { MapGroup } from '../game.ts'
import { firstMaps, fitPool, type MapPool } from '../map-pool.ts'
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

/** A new server's map and rotation in `mode`. */
export const startingMaps = (mode: HldmMode): MapPool => firstMaps(mapsFor(mode), MINUTES, 'crossfire')

/** The settings with a map and rotation their mode offers, as after the mode changes. */
export const fitMaps = <T extends Pick<HldmSettings, 'mode' | 'map' | 'pool' | 'rotate'>>(settings: T): T =>
  fitPool(settings, mapsFor(settings.mode), startingMaps(settings.mode))
