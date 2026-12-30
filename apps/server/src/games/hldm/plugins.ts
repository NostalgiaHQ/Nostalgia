// The plugins of a Half-Life Deathmatch server, and the check of what a host chose of them.
import { supported } from '../goldsrc/amxx.ts'
import { advertisement, pingKicker, welcome } from '../goldsrc/catalog.ts'
import { normalizeOptions } from '../goldsrc/plugins.ts'
import type { AmxxSettings } from '../goldsrc/settings.ts'
import type { Plugin } from '../../shared/types.ts'

// IDs double as filenames: each is in the bundle's halflife folder, compiled for this game (native/build.py).
export const catalog: Plugin[] = [
  {
    id: 'ultimate_sounds',
    name: 'Ultimate Sounds',
    required: true,
    description: 'Announce streaks, headshots and crowbar kills.'
  },
  {
    id: 'votekick',
    name: 'Vote kick',
    required: true,
    description:
      'A player with 5 kills can ask the server to vote someone off, once in 5 minutes. Type /votekick in chat.'
  },
  {
    id: 'nostalgia_admin',
    name: 'Admins',
    required: true,
    description: 'Admins and moderators you choose kick, ban, slap, move players, change the map and start map votes.'
  },
  advertisement,
  welcome,
  pingKicker
]

/** The plugins every server runs. */
export const required: readonly string[] = catalog.filter(plugin => plugin.required).map(plugin => plugin.id)

/**
 * Checks plugin settings from disk or a page, and completes them: the required plugins are on wherever this system has
 * AMX Mod X, and every plugin setting has a value. Settings saved before the game had plugins get a new server's.
 */
export function validateAmxx(input: unknown = { enabled: false, plugins: [] }): AmxxSettings {
  const value = input as Partial<AmxxSettings> | null
  const known = (id: unknown) => catalog.some(plugin => plugin.id === id)
  if (typeof value?.enabled !== 'boolean' || !Array.isArray(value.plugins) || !value.plugins.every(known))
    throw Error('Invalid AMX Mod X settings.')
  const enabled = supported || value.enabled
  const chosen = new Set(value.plugins)
  return {
    enabled,
    plugins: catalog.filter(plugin => (enabled && plugin.required) || chosen.has(plugin.id)).map(plugin => plugin.id),
    options: normalizeOptions(catalog, value.options)
  }
}
