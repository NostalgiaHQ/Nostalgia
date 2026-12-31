// Day of Defeat's maps: the 22 the game comes with. Pure, so pages may import it.
import type { MapGroup } from '../game.ts'
import { firstMaps, fitPool, type MapPool } from '../map-pool.ts'
import type { DodMode } from './modes.ts'
import type { DodSettings } from './settings.ts'

/** The maps both teams take flags on, the most played first. */
export const FLAG_MAPS: readonly string[] = [
  'dod_anzio',
  'dod_avalanche',
  'dod_donner',
  'dod_flash',
  'dod_kalt',
  'dod_caen',
  'dod_chemille',
  'dod_falaise',
  'dod_flugplatz',
  'dod_forest',
  'dod_merderet',
  'dod_northbound',
  'dod_saints',
  'dod_sturm',
  'dod_switch'
]

/** The maps with something to destroy, carry off or hold: most have one side attack against the clock. */
export const MISSION_MAPS: readonly string[] = [
  'dod_charlie',
  'dod_glider',
  'dod_jagd',
  'dod_escape',
  'dod_kraftstoff',
  'dod_vicenza',
  'dod_zalec'
]

/** Every map a Day of Defeat server can be saved with. */
export const ALL_MAPS: readonly string[] = [...FLAG_MAPS, ...MISSION_MAPS]

/** The maps a server running `mode` offers. A mission opens its doors as it goes, which Team Deathmatch never starts. */
export const mapsFor = (mode: DodMode): readonly string[] => (mode === 'dodtdm' ? FLAG_MAPS : ALL_MAPS)

/** `maps` in the groups the map selectors show, each map in one. Empty groups are left out. */
export const mapGroups = (maps: readonly string[]): MapGroup[] =>
  [
    { label: 'Flags', maps: maps.filter(map => FLAG_MAPS.includes(map)) },
    { label: 'Missions', maps: maps.filter(map => MISSION_MAPS.includes(map)) }
  ].filter(group => group.maps.length > 0)

/** Minutes a map plays in a rotation the app makes. */
const MINUTES = 20

/** A new server's map and rotation in `mode`. */
export const startingMaps = (mode: DodMode): MapPool => firstMaps(mapsFor(mode), MINUTES, 'dod_anzio')

/** The settings with a map and rotation their mode offers, as after the mode changes. */
export const fitMaps = <T extends Pick<DodSettings, 'mode' | 'map' | 'pool' | 'rotate'>>(settings: T): T =>
  fitPool(settings, mapsFor(settings.mode), startingMaps(settings.mode))
