// AMX Mod X on a Half-Life Deathmatch server: what goldsrc/built-plugins.ts installs, with the mode's plugin, Capture the
// Flag's files and the bots.
import type { AdvertStore } from '../../main/advert-store.ts'
import { halfLifeSpots } from '../../main/advert.ts'
import { MODE_NAMES } from '../../shared/modes.ts'
import { inBundle } from '../goldsrc/amxx.ts'
import { KILL_SOUNDS } from '../goldsrc/announcer.ts'
import { builtFiles, type BuiltPlugins, installBuilt, writeAmxxCfg } from '../goldsrc/built-plugins.ts'
import type { PluginSettings } from '../goldsrc/settings.ts'
import { prepareBots } from './bots.ts'
import { flagFiles, installFlags } from './flags.ts'
import { library } from './library.ts'
import { MODE_PLUGINS } from './modes.ts'
import { pluginCvars } from './options.ts'
import { catalog } from './plugins.ts'
import type { HldmSettings } from './settings.ts'

const GAME: BuiltPlugins = {
  mod: 'valve',
  library,
  modules: ['engine', 'fakemeta', 'fun', 'hamsandwich'],
  catalog,
  modePlugins: Object.values(MODE_PLUGINS),
  sounds: KILL_SOUNDS,
  spots: halfLifeSpots
}

/** The files a bundle needs to run AMX Mod X and the plugins on Half-Life. */
export const required = (): string[] => [...builtFiles(GAME), ...flagFiles()]

/** Whether this bundle can run AMX Mod X on Half-Life. */
export const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

/** What amxx.cfg is written from. */
type Configured = PluginSettings & Pick<HldmSettings, 'mode' | 'rules'>

export const writeAmxxConfig = (root: string, settings: Configured): void =>
  writeAmxxCfg(root, GAME, settings, pluginCvars(settings.rules, settings.mode))

/**
 * Installs Metamod with AMX Mod X, the mode's plugin, the chosen ones and the bots, and returns the engine's arguments that load them,
 * and whether the bots are among them. There are none where plugins are off, as on a system AMX Mod X isn't built for.
 * `maps` are the server's, for the admin plugin and the advertisement, and `pictures` the host's own for the latter.
 */
export function prepare(
  root: string,
  bundle: string | null,
  settings: Pick<HldmSettings, 'mode' | 'rules' | 'amxx' | 'localAdmin' | 'bots' | 'slots'>,
  maps: readonly string[] = [],
  pictures: AdvertStore | null = null
): { args: string[]; bots: boolean } {
  const modePlugin = MODE_PLUGINS[settings.mode]
  if (!settings.amxx.enabled) {
    if (modePlugin)
      throw Error(`${MODE_NAMES[settings.mode]} needs AMX Mod X, which this build of Nostalgia Server lacks.`)
    if (settings.bots.enabled) throw Error('Bots need AMX Mod X, which this build of Nostalgia Server lacks.')
    return { args: [], bots: false }
  }
  if (!available(bundle))
    throw Error('Required AMX Mod X files are missing. Reinstall Nostalgia Server or run npm run build:amxx.')
  const plugins = [...(modePlugin ? [modePlugin] : []), ...settings.amxx.plugins]
  const { addons, args } = installBuilt(root, bundle, GAME, settings, plugins, maps, pictures)
  if (settings.mode === 'hlctf') installFlags(root, bundle)
  writeAmxxConfig(root, settings)
  return { args, bots: prepareBots(root, bundle, addons, settings.bots, settings.slots) }
}
