// Wolfenstein: Enemy Territory's maps: the six the game comes with, and Nostalgia's own (own-maps.ts). Pure, so pages may
// import it.
import type { MapGroup } from '../game.ts'
import { fitPool, type MapPool } from '../map-pool.ts'
import type { EtSettings } from './settings.ts'

/** The minutes each map gives its attackers, by its own script. The most played maps come first, Nostalgia's own last. */
const OWN_MINUTES: Readonly<Record<string, number>> = {
  oasis: 30,
  goldrush: 30,
  battery: 20,
  radar: 20,
  railgun: 30,
  fueldump: 30,
  siauliai: 20
}

/** The most minutes a match on `map` lasts: the host's `limit`, or without one the map's own. */
export const matchMinutes = (map: string, limit: number): number => limit || (OWN_MINUTES[map] ?? 30)

/** Every map a Wolfenstein: Enemy Territory server can be saved with. */
export const ALL_MAPS: readonly string[] = Object.keys(OWN_MINUTES)

/** `maps` in the groups the map selectors show, each map in one. Empty groups are left out. */
export const mapGroups = (maps: readonly string[]): MapGroup[] =>
  [{ label: 'Objective', maps: maps.filter(map => ALL_MAPS.includes(map)) }].filter(group => group.maps.length > 0)

/** A new server's map and rotation: the first three maps, each for as long as its own match lasts. */
export const startingMaps = (): MapPool => ({
  map: 'oasis',
  pool: Object.entries(OWN_MINUTES)
    .slice(0, 3)
    .map(([map, minutes]) => ({ map, minutes }))
})

/** The settings with a map and rotation the game offers. */
export const fitMaps = <T extends Pick<EtSettings, 'map' | 'pool' | 'rotate'>>(settings: T): T =>
  fitPool(settings, ALL_MAPS, startingMaps())
