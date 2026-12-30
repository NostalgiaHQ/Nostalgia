// Quake III Arena's maps: the ones the game comes with, which of them the free demo has, and which each mode offers.
// Pure, so pages may import it.
import type { MapGroup } from '../game.ts'
import { firstMaps, fitPool, type MapPool } from '../map-pool.ts'
import type { Quake3Mode } from './modes.ts'
import type { Edition } from './settings.ts'

const numbered = (name: string, first: number, last: number): string[] =>
  Array.from({ length: last - first + 1 }, (_, index) => name + (first + index))

const ARENAS = numbered('q3dm', 0, 19)
const TOURNAMENT = numbered('q3tourney', 1, 6)
const FLAGS = numbered('q3ctf', 1, 4)

/** The maps the free demo has. */
export const DEMO_MAPS: readonly string[] = ['q3dm1', 'q3dm7', 'q3dm17', 'q3tourney2']

/** The maps each mode offers with the full game, the ones made for it first. */
const MODE_MAPS: Readonly<Record<Quake3Mode, readonly string[]>> = {
  q3ffa: [...ARENAS, ...TOURNAMENT],
  q3tdm: ARENAS,
  q3duel: [...TOURNAMENT, ...ARENAS],
  q3ctf: FLAGS
}

/** Every map a Quake III Arena server can be saved with. */
export const ALL_MAPS: readonly string[] = [...ARENAS, ...TOURNAMENT, ...FLAGS]

/** The map a new server of each mode starts on: one the demo has, except in Capture the Flag, which it lacks. */
const FIRST: Readonly<Record<Quake3Mode, string>> = {
  q3ffa: 'q3dm17',
  q3tdm: 'q3dm7',
  q3duel: 'q3tourney2',
  q3ctf: 'q3ctf1'
}

/** The maps a server running `mode` offers: all of the mode's, or with `edition` only those its files have. */
export function mapsFor(mode: Quake3Mode, edition?: Edition | null): string[] {
  const maps = MODE_MAPS[mode]
  return edition === 'demo' ? maps.filter(map => DEMO_MAPS.includes(map)) : [...maps]
}

/** Minutes a map plays in a rotation the app makes. */
const MINUTES = 15

/** A new server's map and rotation in `mode`: its first map, then the others the demo has, or its first three. */
export function startingMaps(mode: Quake3Mode): MapPool {
  const map = FIRST[mode]
  const demo = mapsFor(mode, 'demo')
  const others = (demo.length > 1 ? demo : mapsFor(mode)).filter(other => other !== map)
  return firstMaps([map, ...others], MINUTES, map)
}

/** The settings with a map and rotation their mode offers, as after the mode changes. */
export const fitMaps = <T extends MapPool & { mode: Quake3Mode; rotate: boolean }>(settings: T): T =>
  fitPool(settings, mapsFor(settings.mode), startingMaps(settings.mode))

/** `maps` in the groups the map selectors show, each map in one. Empty groups are left out. */
export function mapGroups(maps: readonly string[]): MapGroup[] {
  return [
    { label: 'Arenas', maps: maps.filter(map => ARENAS.includes(map)) },
    { label: 'Tournament maps', maps: maps.filter(map => TOURNAMENT.includes(map)) },
    { label: 'Capture the Flag maps', maps: maps.filter(map => FLAGS.includes(map)) }
  ].filter(group => group.maps.length > 0)
}
