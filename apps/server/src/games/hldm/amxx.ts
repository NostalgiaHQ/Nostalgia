// AMX Mod X on a Half-Life Deathmatch server: its modules, with gamedata measured for our own game library
// (native/halflife_gamedata.py), and its plugins, which the bundle has beside that library.
import fs from 'node:fs'
import path from 'node:path'
import {
  coreFiles,
  inBundle,
  installGamedata,
  localAdminCvar,
  openAddons,
  writeLists,
  writeMapList
} from '../goldsrc/amxx.ts'
import { announcerFiles, installAnnouncer, KILL_SOUNDS } from '../goldsrc/announcer.ts'
import { moduleFile } from '../goldsrc/libraries.ts'
import { optionCvars } from '../goldsrc/plugins.ts'
import type { PluginSettings } from '../goldsrc/settings.ts'
import type { AdvertStore } from '../../main/advert-store.ts'
import { advertSprite, halfLifeSpots, installAdvert } from '../../main/advert.ts'
import { pictureOf } from '../../shared/advert-picture.ts'
import { MODE_NAMES } from '../../shared/modes.ts'
import { prepareBots } from './bots.ts'
import { flagFiles, installFlags } from './flags.ts'
import { BUNDLE_FOLDER, libraryName } from './library.ts'
import { MODE_PLUGINS } from './modes.ts'
import { pluginCvars } from './options.ts'
import { catalog } from './plugins.ts'
import type { HldmSettings } from './settings.ts'

/** The modules every server loads. */
export const MODULES = ['engine', 'fakemeta', 'fun', 'hamsandwich'] as const

const GAMEDATA = `${BUNDLE_FOLDER}/gamedata`
/** A plugin's file in the bundle: this game's build of it. */
const pluginFile = (id: string): string => `${BUNDLE_FOLDER}/${id}.amxx`

/** The files a bundle needs to run AMX Mod X and the plugins on Half-Life. */
export const required = (): string[] => [
  ...coreFiles(),
  ...MODULES.map(moduleFile),
  `${GAMEDATA}/common.games/master.games.txt`,
  `${GAMEDATA}/common.games/virtual.games/valve/offsets-common.txt`,
  `${GAMEDATA}/common.games/entities.games/valve/offsets-cbaseplayer.txt`,
  // The gamedata fits this library alone, which goes into the engine folder with it.
  `${BUNDLE_FOLDER}/${libraryName()}`,
  ...catalog.map(plugin => pluginFile(plugin.id)),
  ...Object.values(MODE_PLUGINS).map(pluginFile),
  ...announcerFiles(KILL_SOUNDS),
  advertSprite,
  halfLifeSpots,
  ...flagFiles()
]

/** Whether this bundle can run AMX Mod X on Half-Life. */
export const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

/** What amxx.cfg is written from. */
type Configured = PluginSettings & Pick<HldmSettings, 'mode' | 'rules'>

/** amxx.cfg, which AMX Mod X runs on every map once its plugins have registered their variables. */
export function writeAmxxConfig(root: string, { amxx, localAdmin, mode, rules }: Configured): void {
  fs.writeFileSync(
    path.join(root, 'valve/addons/amxmodx/configs/amxx.cfg'),
    [localAdminCvar(localAdmin), ...optionCvars(catalog, amxx), ...pluginCvars(rules, mode), ''].join('\n')
  )
}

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
  const { enabled } = settings.amxx
  const modePlugin = MODE_PLUGINS[settings.mode]
  if (!enabled) {
    if (modePlugin)
      throw Error(`${MODE_NAMES[settings.mode]} needs AMX Mod X, which this build of Nostalgia Server lacks.`)
    if (settings.bots.enabled) throw Error('Bots need AMX Mod X, which this build of Nostalgia Server lacks.')
    return { args: [], bots: false }
  }
  if (!available(bundle))
    throw Error('Required AMX Mod X files are missing. Reinstall Nostalgia Server or run npm run build:amxx.')
  const addons = openAddons(root, bundle, 'valve', MODULES)
  installGamedata(addons, path.join(bundle, GAMEDATA))
  installAnnouncer(root, bundle, 'valve', KILL_SOUNDS)
  installAdvert({
    game: path.join(root, 'valve'),
    bundle,
    spots: halfLifeSpots,
    maps,
    picture: pictures?.read(pictureOf(settings.amxx.options))
  })
  if (settings.mode === 'hlctf') installFlags(root, bundle)
  writeMapList(addons, maps)
  writeAmxxConfig(root, settings)
  const plugins = [...(modePlugin ? [modePlugin] : []), ...settings.amxx.plugins]
  for (const id of plugins) addons.copy(pluginFile(id), 'amxmodx/plugins')
  const args = writeLists(addons, {
    library: `dlls/${libraryName()}`,
    modules: MODULES,
    plugins: plugins.map(id => id + '.amxx')
  })
  return { args, bots: prepareBots(root, bundle, addons, settings.bots, settings.slots) }
}
