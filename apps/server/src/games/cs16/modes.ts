// Counter-Strike 1.6's modes: Classic, or the one game mode plugin AMX Mod X runs. Pure, so pages may import it.
import type { GameMode } from '../../shared/modes.ts'
import type { Bots, Cs16Settings } from './settings.ts'

export type Cs16Mode = 'classic' | 'zombie' | 'war3' | 'csdm' | 'gungame' | 'td'

/** The plugins that make a server a game mode (the catalog's tier 1), with that mode. A server with none is classic. */
export const MODE_PLUGINS: Readonly<Record<string, Exclude<Cs16Mode, 'classic'>>> = {
  zombie_plague: 'zombie',
  war3ft: 'war3',
  nostalgia_csdm: 'csdm',
  nostalgia_gungame: 'gungame',
  nostalgia_td: 'td'
}

/** The most players a Tower Defence server takes: its maps have a start for each. */
export const TD_PLAYERS = 16

/** The mode a server runs: its game mode plugin's, when AMX Mod X runs one. Settings allow one at most. */
export function modeOf(settings: Pick<Cs16Settings, 'amxx'>): Cs16Mode {
  if (!settings.amxx.enabled) return 'classic'
  return settings.amxx.plugins.map(id => MODE_PLUGINS[id]).find(mode => mode !== undefined) ?? 'classic'
}

/** The plugins with `mode`'s plugin in place of any other game mode's: none for Classic. The others stay. */
export function withMode(plugins: readonly string[], mode: GameMode): string[] {
  const kept = plugins.filter(id => MODE_PLUGINS[id] === undefined)
  const plugin = Object.keys(MODE_PLUGINS).find(id => MODE_PLUGINS[id] === mode)
  return plugin ? [...kept, plugin] : kept
}

/** The settings running `mode`. Their maps are fitted to it when the settings are checked (config.ts). */
export const inMode = <T extends Pick<Cs16Settings, 'amxx'>>(settings: T, mode: GameMode): T => ({
  ...settings,
  amxx: { ...settings.amxx, plugins: withMode(settings.amxx.plugins, mode) }
})

/** Whether a server can have bots: in Tower Defence nobody plays against the builders but its creatures. */
export const hasBots = (settings: Pick<Cs16Settings, 'amxx'>): boolean => modeOf(settings) !== 'td'

/** The bots a server runs: none in Tower Defence, whatever its settings say. They stay saved for its other modes. */
export const botsOf = (settings: Pick<Cs16Settings, 'amxx' | 'bots'>): Bots =>
  hasBots(settings) ? settings.bots : { ...settings.bots, enabled: false }

/** In a free for all the game takes a team message to everyone. */
export function freeForAll({ amxx }: Pick<Cs16Settings, 'amxx'>): boolean {
  if (!amxx.enabled) return false
  const plugin = ['nostalgia_csdm', 'nostalgia_gungame'].find(id => amxx.plugins.includes(id))
  // It is what these modes start with.
  return !!plugin && (amxx.options[plugin]?.mode ?? 'ffa') === 'ffa'
}
