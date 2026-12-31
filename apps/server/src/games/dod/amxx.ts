// AMX Mod X on a Day of Defeat server: what goldsrc/built-plugins.ts installs, with the mode's plugin, and the bots.
import type { AdvertStore } from '../../main/advert-store.ts'
import { dodSpots } from '../../main/advert.ts'
import { MODE_NAMES } from '../../shared/modes.ts'
import { inBundle } from '../goldsrc/amxx.ts'
import { KILL_SOUNDS } from '../goldsrc/announcer.ts'
import { builtFiles, type BuiltPlugins, installBuilt, writeAmxxCfg } from '../goldsrc/built-plugins.ts'
import type { PluginSettings } from '../goldsrc/settings.ts'
import { prepareBots } from './bots.ts'
import { library } from './library.ts'
import { MODE_PLUGINS } from './modes.ts'
import { pluginCvars } from './options.ts'
import { catalog } from './plugins.ts'
import type { DodSettings } from './settings.ts'

/**
 * What every server runs for the play page, which no host switches: marks that tell its scoreboard who is a bot, which
 * YaPB doesn't make, and the killer's distance and health for whoever dies.
 */
const PAGE_PLUGINS = ['nostalgia_bots', 'nostalgia_killer'] as const

const GAME: BuiltPlugins = {
  mod: 'dod',
  library,
  modules: ['engine', 'fakemeta', 'fun', 'hamsandwich'],
  catalog,
  modePlugins: [...PAGE_PLUGINS, ...Object.values(MODE_PLUGINS)],
  sounds: KILL_SOUNDS,
  spots: dodSpots
}

/** The files a bundle needs to run AMX Mod X and the plugins on Day of Defeat. */
export const required = (): string[] => builtFiles(GAME)

/** Whether this bundle can run AMX Mod X on Day of Defeat. */
export const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

/** What amxx.cfg is written from. */
type Configured = PluginSettings & Pick<DodSettings, 'mode' | 'rules'>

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
  settings: Pick<DodSettings, 'mode' | 'rules' | 'amxx' | 'localAdmin' | 'bots' | 'slots'>,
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
  const plugins = [...PAGE_PLUGINS, ...(modePlugin ? [modePlugin] : []), ...settings.amxx.plugins]
  const { addons, args } = installBuilt(root, bundle, GAME, settings, plugins, maps, pictures)
  writeAmxxConfig(root, settings)
  return { args, bots: prepareBots(root, bundle, addons, settings.bots, settings.slots) }
}
