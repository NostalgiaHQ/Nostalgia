// The maps a Counter-Strike 1.6 server offers in each game mode: the stock maps and Nostalgia's map pack, where Zombie Plague's zm_ maps,
// GunGame's gg_ maps and Tower Defence's td_ maps show only on servers running that mode, and first there. The lists are the site's
// (packages/protocol/src/maps.ts), which also has each map's picture. Shared by the main process, which checks
// settings and launches the server, and the renderer, which lists the maps.
import { ALL_PACK_MAPS, MODE_MAPS, mapsForMode } from '../../../../../packages/protocol/src/maps.ts'
import { modeOf } from './modes.ts'
import type { Cs16Settings as Settings } from './settings.ts'
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { MapGroup } from '../game.ts'
import { firstMaps, fitPool, type MapPool } from '../map-pool.ts'

/** The stock maps, the most played first: how the map lists show them. */
export const STOCK_MAPS: readonly string[] = [
  'de_dust2',
  'de_inferno',
  'de_nuke',
  'de_dust',
  'de_train',
  'de_aztec',
  'de_cbble',
  'cs_office',
  'cs_italy',
  'cs_assault',
  'cs_militia',
  'as_oilrig',
  'cs_747',
  'cs_backalley',
  'cs_estate',
  'cs_havana',
  'cs_siege',
  'de_airstrip',
  'de_chateau',
  'de_piranesi',
  'de_prodigy',
  'de_storm',
  'de_survivor',
  'de_torn',
  'de_vertigo'
]

/** Every map known at build time. The server discovers additional maps in the installed pack. */
export const ALL_MAPS: readonly string[] = [...STOCK_MAPS, ...ALL_PACK_MAPS]

/** The maps a server running `mode` offers: its own maps first, then the stock maps and the pack's other maps. */
export function mapsFor(mode: GameMode, extra: readonly string[] = []): string[] {
  const maps = mapsForMode(mode, STOCK_MAPS)
  // Releases newer than the app use the pack's usual mode prefixes.
  maps.splice(modeMaps(mode).length, 0, ...extra.filter(map => exclusiveMode(map) === mode))
  // Tower Defence plays on nothing but its own.
  return mode === 'td' ? maps : maps.concat(extra.filter(map => !exclusiveMode(map)))
}

const PREFIXES: Readonly<Record<string, GameMode>> = { zm_: 'zombie', gg_: 'gungame', td_: 'td' }
const exclusiveMode = (map: string): GameMode | undefined => PREFIXES[map.slice(0, 3).toLowerCase()]

/** A possible pack map name. The admin plugin stores names in 32 bytes including the terminator. */
export const inPack = (map: string): boolean =>
  /^[a-z0-9_][a-z0-9_.-]{0,30}$/i.test(map) && !STOCK_MAPS.includes(map.toLowerCase())

/** The pack's maps a server running `mode` lists first, under the mode's name: none for a mode without its own. */
const modeMaps = (mode: GameMode): readonly string[] =>
  Object.hasOwn(MODE_MAPS, mode) ? MODE_MAPS[mode as keyof typeof MODE_MAPS] : []

/**
 * `maps` (the list of a server running `mode`, from mapsFor) in the groups the map selectors show, each map in one:
 * the mode's own maps under its name, the maps the game comes with, then the map pack's others. Empty groups are left
 * out.
 */
export function mapGroups(maps: readonly string[], mode: GameMode): MapGroup[] {
  const own = (map: string) => modeMaps(mode).includes(map) || exclusiveMode(map) === mode
  return [
    { label: `${MODE_NAMES[mode]} maps`, maps: maps.filter(own) },
    { label: 'Counter-Strike 1.6', maps: maps.filter(map => STOCK_MAPS.includes(map)) },
    { label: 'Nostalgia map pack', maps: maps.filter(map => inPack(map) && !own(map)) }
  ].filter(group => group.maps.length > 0)
}

/** Minutes a map plays in a rotation the app makes. */
const MINUTES = 20

/** A new server's map and rotation in `mode`. */
export const startingMaps = (mode: GameMode): MapPool => firstMaps(mapsFor(mode), MINUTES, 'de_dust2')

/** The settings with a map and rotation their game mode offers, as after the mode changes. */
export function fitMaps<T extends Pick<Settings, 'map' | 'pool' | 'rotate' | 'amxx'>>(
  settings: T,
  extra: readonly string[] = []
): T {
  const mode = modeOf(settings)
  return fitPool(settings, mapsFor(mode, extra), startingMaps(mode))
}
