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
}

/** A server's bots, saved with it. */
export type BotSettings = {
  enabled: boolean
  /** Bots join until the server has this many players, and one leaves each time a person joins. */
  fill: number
  /** 0 to 4, Newbie to Godlike. */
  skill: number
  /** Bots play on an empty server too. Off, they come when a person joins and leave with the last one. */
  playWhenEmpty: boolean
}
