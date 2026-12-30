// What the servers of the GoldSrc games have in common beyond the settings every game's server has: AMX Mod X with its
// plugins, and whether players on the host's computer are admins. Types only, so pages may import it.
import type { Plugin } from '../../shared/types.ts'

/**
 * Each plugin's settings, by plugin and then setting, as the IDs of the chosen values: `{ war3ft: { xp: 'saved' } }`.
 * Every setting in the catalog has a value, the default unless the host chose another, whether or not the plugin runs.
 */
export type PluginOptions = Record<string, Record<string, string>>

export type AmxxSettings = { enabled: boolean; plugins: string[]; options: PluginOptions }

export type PluginSettings = {
  amxx: AmxxSettings
  /** Players joining from this computer are admins (desktop app only; Docker can't tell who is local). */
  localAdmin: boolean
}

/** What the pages of a server with plugins get beyond the common snapshot. */
export type PluginView = {
  catalog: Plugin[]
  amxxAvailable: boolean
  /** How many maps have advertisement spots, for the advertisement plugin's summary. */
  advertMaps?: number
}
