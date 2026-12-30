// What a host may choose of a game's plugins, checked: the settings from disk or a page, and a page's save of them.
import type { CommonSettings, Plugin } from '../../shared/types.ts'
import type { ControlHost, GameControl } from '../driver.ts'
import { supported } from './amxx.ts'
import { keepsLocked, normalizeOptions } from './plugins.ts'
import type { AmxxSettings, PluginSettings } from './settings.ts'

/** The plugins of a catalog that every server runs. */
export const requiredOf = (catalog: readonly Plugin[]): readonly string[] =>
  catalog.filter(plugin => plugin.required).map(plugin => plugin.id)

/**
 * Checks plugin settings from disk or a page, and completes them: the required plugins are on wherever this system has
 * AMX Mod X, and every plugin setting has a value. Settings saved before the game had plugins get a new server's.
 */
export function checkAmxx(catalog: readonly Plugin[], input: unknown = { enabled: false, plugins: [] }): AmxxSettings {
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

/** The controller's part that keeps a server's `required` plugins on. */
export const lockedPlugins = <S extends CommonSettings & PluginSettings>(
  host: Pick<ControlHost<S>, 'settings'>,
  required: readonly string[]
): Required<Pick<GameControl<S>, 'loaded' | 'incoming'>> => ({
  // The plugins a profile names change between releases: the checked list is the one to keep.
  loaded: (previous, settings) => supported && JSON.stringify(previous.amxx) !== JSON.stringify(settings.amxx),
  incoming(next, input) {
    const current = host.settings()
    if (supported && !keepsLocked(required, current.amxx, next.amxx, input))
      throw Error('AMX Mod X and all locked plugins are required on this server.')
    // The Admins section's switch saves this one, so a form with an older value must not undo it.
    return { ...next, localAdmin: current.localAdmin }
  }
})
