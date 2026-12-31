// OpenArena's maps that Nostalgia has packs for, and which each mode offers, as the maps' authors made them for it. Pure,
// so pages may import it.
import type { MapGroup } from '../game.ts'
import { firstMaps, fitPool, type MapPool } from '../map-pool.ts'
import type { OpenArenaMode } from './modes.ts'

const ARENAS: readonly string[] = [
  'aggressor',
  'am_lavaarena',
  'am_spacecont',
  'am_underworks2',
  'blitzkrieg3',
  'czest1dm',
  'czest1tourney',
  'kaos2',
  'mlca1',
  'oa_dm1',
  'oa_dm2',
  'oa_dm3',
  'oa_dm4',
  'oa_dm5',
  'oa_dm7',
  'oa_koth1',
  'oa_koth2',
  'oa_minia',
  'oa_pvomit',
  'oa_rpg3dm2',
  'oa_shine',
  'oa_shouse',
  'pul1duel-oa',
  'pxlfan',
  'sleekgrinder',
  'slimefac',
  'suspended'
]

/** The maps with a base and a flag for each team. */
const FLAGS: readonly string[] = [
  'am_lavactf',
  'am_lavactfxl',
  'am_mckinleyish2',
  'am_thornish',
  'cbctf1',
  'ctf_compromise',
  'ctf_gate1',
  'ctf_inyard',
  'czest2ctf',
  'czest3ctf',
  'delta',
  'hydronex2',
  'mlctf1beta',
  'oa_bases3',
  'oa_bases3p3ta',
  'oa_bases7',
  'oa_ctf2',
  'oa_reptctf11',
  'oa_spirit3',
  'oa_thor',
  'oasago1',
  'oasago2',
  'ps37ctf2',
  'ps9ctf',
  'pul1ctf'
]

/** Every map an OpenArena server can be saved with. */
export const ALL_MAPS: readonly string[] = [...ARENAS, ...FLAGS]

/** The maps each mode offers. */
const MODE_MAPS: Readonly<Record<OpenArenaMode, readonly string[]>> = {
  oaffa: ARENAS,
  oaduel: [
    'aggressor',
    'am_lavaarena',
    'blitzkrieg3',
    'czest1dm',
    'oa_dm4',
    'oa_dm7',
    'oa_minia',
    'oa_rpg3dm2',
    'oa_shouse',
    'pul1duel-oa',
    'pxlfan',
    'slimefac'
  ],
  oatdm: [
    'am_underworks2',
    'czest1dm',
    'kaos2',
    'mlca1',
    'oa_dm1',
    'oa_dm3',
    'oa_dm5',
    'oa_koth1',
    'oa_koth2',
    'oa_shouse',
    'pxlfan',
    'sleekgrinder'
  ],
  oactf: FLAGS,
  oaelim: ['am_underworks2', 'czest1dm', 'mlca1', 'oa_minia', 'oa_shouse', ...FLAGS]
}

/** The maps a new server of each mode goes through, the one it starts on first. */
const FIRST: Readonly<Record<OpenArenaMode, readonly string[]>> = {
  oaffa: ['oa_dm1', 'aggressor', 'oa_shouse'],
  oaduel: ['oa_dm4', 'pul1duel-oa', 'oa_minia'],
  oatdm: ['oa_dm5', 'oa_dm1', 'kaos2'],
  oactf: ['oa_ctf2', 'czest3ctf', 'ps37ctf2'],
  oaelim: ['oa_shouse', 'czest1dm', 'oa_ctf2']
}

/** The maps a server running `mode` offers. */
export const mapsFor = (mode: OpenArenaMode): string[] => [...MODE_MAPS[mode]]

/** Minutes a map plays in a rotation the app makes. */
const MINUTES = 15

/** A new server's map and rotation in `mode`. */
export const startingMaps = (mode: OpenArenaMode): MapPool =>
  firstMaps(FIRST[mode], MINUTES, FIRST[mode][0] ?? 'oa_dm1')

/** The settings with a map and rotation their mode offers, as after the mode changes. */
export const fitMaps = <T extends MapPool & { mode: OpenArenaMode; rotate: boolean }>(settings: T): T =>
  fitPool(settings, mapsFor(settings.mode), startingMaps(settings.mode))

/** `maps` in the groups the map selectors show, each map in one. Empty groups are left out. */
export function mapGroups(maps: readonly string[]): MapGroup[] {
  return [
    { label: 'Arenas', maps: maps.filter(map => ARENAS.includes(map)) },
    { label: 'Maps with two bases', maps: maps.filter(map => FLAGS.includes(map)) }
  ].filter(group => group.maps.length > 0)
}
