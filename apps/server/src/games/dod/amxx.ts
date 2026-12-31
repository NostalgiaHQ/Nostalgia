// AMX Mod X on a Day of Defeat server: what goldsrc/built-plugins.ts installs, and the bots.
import type { AdvertStore } from '../../main/advert-store.ts'
import { dodSpots } from '../../main/advert.ts'
import { inBundle } from '../goldsrc/amxx.ts'
import { KILL_SOUNDS } from '../goldsrc/announcer.ts'
import { builtFiles, type BuiltPlugins, installBuilt, writeAmxxCfg } from '../goldsrc/built-plugins.ts'
import type { PluginSettings } from '../goldsrc/settings.ts'
import { prepareBots } from './bots.ts'
import { library } from './library.ts'
import { catalog } from './plugins.ts'
import type { DodSettings } from './settings.ts'

/** Marks bots as bots, which YaPB doesn't: the play page's scoreboard shows it. */
const BOT_MARKS = 'nostalgia_bots'

const GAME: BuiltPlugins = {
  mod: 'dod',
  library,
  modules: ['engine', 'fakemeta', 'fun', 'hamsandwich'],
  catalog,
  modePlugins: [BOT_MARKS],
  sounds: KILL_SOUNDS,
  spots: dodSpots
}

/** The files a bundle needs to run AMX Mod X and the plugins on Day of Defeat. */
export const required = (): string[] => builtFiles(GAME)

/** Whether this bundle can run AMX Mod X on Day of Defeat. */
export const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

export const writeAmxxConfig = (root: string, settings: PluginSettings): void => writeAmxxCfg(root, GAME, settings, [])

/**
 * Installs Metamod with AMX Mod X, the chosen plugins and the bots, and returns the engine's arguments that load them,
 * and whether the bots are among them. There are none where plugins are off, as on a system AMX Mod X isn't built for.
 * `maps` are the server's, for the admin plugin and the advertisement, and `pictures` the host's own for the latter.
 */
export function prepare(
  root: string,
  bundle: string | null,
  settings: Pick<DodSettings, 'amxx' | 'localAdmin' | 'bots' | 'slots'>,
  maps: readonly string[] = [],
  pictures: AdvertStore | null = null
): { args: string[]; bots: boolean } {
  if (!settings.amxx.enabled) {
    if (settings.bots.enabled) throw Error('Bots need AMX Mod X, which this build of Nostalgia Server lacks.')
    return { args: [], bots: false }
  }
  if (!available(bundle))
    throw Error('Required AMX Mod X files are missing. Reinstall Nostalgia Server or run npm run build:amxx.')
  const plugins = [BOT_MARKS, ...settings.amxx.plugins]
  const { addons, args } = installBuilt(root, bundle, GAME, settings, plugins, maps, pictures)
  writeAmxxConfig(root, settings)
  return { args, bots: prepareBots(root, bundle, addons, settings.bots, settings.slots) }
}
