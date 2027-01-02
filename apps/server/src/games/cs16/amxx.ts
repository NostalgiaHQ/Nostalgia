// AMX Mod X on a Counter-Strike server: the check of what a host chose from the catalog (catalog.ts), which files that
// needs, and its installation in the engine folder.
import fs from 'node:fs'
import path from 'node:path'
import { defaultRules } from './options.ts'
import { choiceCvars, normalizeOptions, optionCvars, pluginSettings } from '../goldsrc/plugins.ts'
import type { AmxxSettings } from '../goldsrc/settings.ts'
import type { Rules } from './settings.ts'
import type { Plugin } from '../../shared/types.ts'
import type { AdvertStore } from '../../main/advert-store.ts'
import { pictureOf } from '../../shared/advert-picture.ts'
import { advertEditor, advertEditorPlugin, advertFiles, installAdvert } from '../../main/advert.ts'
import {
  coreFiles,
  inBundle,
  installGamedata,
  localAdminCvar,
  openAddons,
  supported,
  writeLists,
  writeMapList
} from '../goldsrc/amxx.ts'
import { announcerFiles, installAnnouncer, KILL_SOUNDS, ROUND_SOUNDS } from '../goldsrc/announcer.ts'
import { moduleFile } from '../goldsrc/libraries.ts'
import { catalog } from './catalog.ts'
import { gamedata, gamedataFits, gameLibrary } from './gamedata.ts'
import { tdFiles } from './td.ts'
import { war3Config, war3Configs } from './war3-config.ts'
import * as zombie from './zombie.ts'

const modes = catalog.filter(plugin => plugin.tier === 1).map(plugin => plugin.id)
// Game modes installed from their own folder with their own plugin list, not as one plugin file.
const packs = new Set(['zombie_plague'])

/** The catalog's plugin with this id. An id the catalog doesn't have gets a plugin with no settings. */
const fromCatalog = (id: string): Plugin =>
  catalog.find(plugin => plugin.id === id) ?? { id, name: id, description: '' }

/** The modules a plugin needs: its own, and those of every choice its settings have, whichever is chosen. */
function pluginModules(plugin: Plugin): string[] {
  const chosen = (plugin.options ?? []).flatMap(setting => setting.choices.flatMap(choice => choice.modules ?? []))
  return [...new Set([...(plugin.modules ?? []), ...chosen])]
}

export const required = catalog.filter(plugin => plugin.required).map(plugin => plugin.id)
// Nostalgia Server's own plugin for the rules the game has no setting for (native/plugins/nostalgia_rules.sma). Every AMX Mod
// X server runs it, outside the catalog, with the CStrike module whose buy forward it uses.
export const rulesPlugin = 'nostalgia_rules.amxx'
/** Nostalgia Server's plugin that warns about the final round and waits for it to end before the map changes. */
export const mapChangePlugin = 'nostalgia_mapchange.amxx'
// The first round on a map, for Classic and War3FT. Other modes own their round rules, respawns or progression.
export const warmupPlugin = 'nostalgia_warmup.amxx'
const classic = (plugins: readonly string[]) => !plugins.some(id => modes.includes(id))
const warmup = (plugins: readonly string[]) => classic(plugins) || plugins.includes('war3ft')
// Nostalgia Server's own plugin that sends blood only to the players who want it (native/plugins/nostalgia_blood.sma), so a
// player who turns blood off draws none. Every AMX Mod X server runs it too, outside the catalog, with Fakemeta.
export const bloodPlugin = 'nostalgia_blood.amxx'
// Xash and ReGameDLL know which clients are bots, but don't publish that in userinfo for the web scoreboard.
export const botsPlugin = 'nostalgia_bots.amxx'
// Reinforce smoke grenades without replacing the client event.
export const smokePlugin = 'nostalgia_smoke.amxx'
export const smokeSprite = 'sprites/nostalgia_smoke.spr'
const coreModules = ['csx', 'cstrike', 'fakemeta']
export const sounds: readonly string[] = [...KILL_SOUNDS, ...ROUND_SOUNDS]

/**
 * Checks AMX Mod X settings from disk or IPC and normalises them: required plugins are on where applicable, and every plugin
 * setting has a value.
 */
export function validateAmxx(input: unknown = { enabled: false, plugins: [] }): AmxxSettings {
  const value = input as Partial<AmxxSettings> | null
  if (
    typeof value?.enabled !== 'boolean' ||
    !Array.isArray(value.plugins) ||
    value.plugins.some(id => typeof id !== 'string') ||
    value.plugins.length > catalog.length + (value.plugins.includes('serverinfo') ? 1 : 0) ||
    new Set(value.plugins).size !== value.plugins.length ||
    value.plugins.some(id => id !== 'serverinfo' && !catalog.some(plugin => plugin.id === id))
  ) {
    throw Error('Invalid AMX Mod X settings.')
  }
  // Ignore the removed plugin in old profiles so they keep launching without restoring it.
  const chosen = value.plugins.filter(id => id !== 'serverinfo')
  if (modes.filter(id => chosen.includes(id)).length > 1) {
    throw Error('Choose only one gameplay mode per server.')
  }
  // Normalize old profiles, IPC submissions and launch plans identically.
  // Required entries cannot be removed by editing the JSON or disabling the core.
  const enabled = supported || value.enabled
  const deathmatch = chosen.includes('nostalgia_csdm')
  const plugins = catalog
    .filter(p => !(deathmatch && p.id === 'nadedrop') && ((enabled && p.required) || chosen.includes(p.id)))
    .map(p => p.id)
  return { enabled, plugins, options: normalizeOptions(catalog, value.options) }
}

// War3FT's, Zombie Plague's and Tower Defence's files are checked only when a server selects them, so a bundle built
// without them still runs every other plugin.
export function available(bundle: string | null, plugins: readonly string[] = [], editor = advertEditor()): boolean {
  const war3 = plugins.includes('war3ft')
  const optional = ['war3ft', 'nostalgia_td']
  const checked = catalog.filter(p => !packs.has(p.id) && (!optional.includes(p.id) || plugins.includes(p.id)))
  return (
    !!bundle &&
    inBundle(bundle, [
      ...coreFiles(),
      rulesPlugin,
      mapChangePlugin,
      ...(warmup(plugins) ? [warmupPlugin] : []),
      bloodPlugin,
      botsPlugin,
      smokePlugin,
      smokeSprite,
      moduleFile('cstrike'),
      moduleFile('fakemeta'),
      ...checked.map(p => p.id + '.amxx'),
      ...checked.flatMap(p => pluginModules(p).map(moduleFile)),
      ...(plugins.includes('zombie_plague') ? zombie.required(bundle) : []),
      moduleFile('csx'),
      'csstats.amxx',
      'statsx.txt',
      ...gamedata,
      'regamedll.txt',
      ...advertFiles,
      ...(editor ? [advertEditorPlugin] : []),
      ...(plugins.includes('nostalgia_td') ? tdFiles : []),
      ...(war3 ? ['war3FT.txt', 'wc3.css', ...war3Configs.map(file => 'war3ft/' + file)] : []),
      ...announcerFiles(sounds)
    ])
  )
}

/** The first selected plugin whose files this bundle lacks. */
export function unavailable(bundle: string | null, plugins: readonly string[]): Plugin | undefined {
  return catalog.find(p => plugins.includes(p.id) && !available(bundle, [p.id]))
}

/** The variables Nostalgia Server's rules plugin reads, one "name value" line each, for amxx.cfg or the live console. */
export function pluginCvars(rules: Pick<Rules, 'shield' | 'bombTimer' | 'warmup'>): string[] {
  return [
    'nostalgia_shield ' + (rules.shield ? '1' : '0'),
    'nostalgia_bombtimer ' + (rules.bombTimer ? '1' : '0'),
    'nostalgia_warmup ' + (rules.warmup ? '1' : '0')
  ]
}

/** amxx.cfg, which AMX Mod X runs on every map once its plugins have registered their variables. */
export function writeAmxxConfig(
  root: string,
  rules: Pick<Rules, 'shield' | 'bombTimer' | 'warmup'>,
  amxx: AmxxSettings,
  localAdmin = false
): void {
  // Identify players by name on servers without Steam IDs.
  fs.writeFileSync(
    path.join(root, 'cstrike/addons/amxmodx/configs/amxx.cfg'),
    ['csstats_rank 0', ...pluginCvars(rules), localAdminCvar(localAdmin), ...optionCvars(catalog, amxx), ''].join('\n')
  )
}

/**
 * Installs Metamod and AMX Mod X with the selected plugins, and returns the engine's arguments that load them. `maps`
 * are the server's maps, for the admin plugin's map list.
 */
export function prepare(
  root: string,
  bundle: string | null,
  settings: unknown,
  rules: Rules = defaultRules(),
  maps: readonly string[] = [],
  editor = advertEditor(),
  advertPictures: AdvertStore | null = null,
  localAdmin = false
): string[] {
  const amxx = validateAmxx(settings)
  const { enabled, plugins, options } = amxx
  if (!enabled) return []
  if (!bundle || !available(bundle, [], editor))
    throw Error('Required AMX Mod X files are missing. Reinstall Nostalgia Server or run npm run build:amxx.')
  const missing = unavailable(bundle, plugins)
  if (missing) throw Error(`${missing.name} is not in this build yet. Turn it off, or run npm run build:amxx.`)

  const installed = openAddons(root, bundle, 'cstrike', coreModules)
  const { folder: addons, copy } = installed
  copy(rulesPlugin, 'amxmodx/plugins')
  if (warmup(plugins)) copy(warmupPlugin, 'amxmodx/plugins')
  copy(mapChangePlugin, 'amxmodx/plugins')
  copy(bloodPlugin, 'amxmodx/plugins')
  copy(botsPlugin, 'amxmodx/plugins')
  copy(smokePlugin, 'amxmodx/plugins')
  fs.mkdirSync(path.join(root, 'cstrike', 'sprites'), { recursive: true })
  fs.copyFileSync(path.join(bundle, smokeSprite), path.join(root, 'cstrike', smokeSprite))
  installAdvert({
    game: path.join(root, 'cstrike'),
    bundle,
    maps,
    editor,
    picture: advertPictures?.read(pictureOf(options))
  })
  copy('csstats.amxx', 'amxmodx/data')
  copy('statsx.txt', 'amxmodx/data/lang')
  installGamedata(installed, gamedataFits(root, bundle) ? path.join(bundle, 'gamedata') : null)
  installAnnouncer(root, bundle, 'cstrike', sounds)
  const modules = [...coreModules]
  for (const plugin of catalog.filter(p => plugins.includes(p.id))) {
    const extra = pluginSettings(plugin, options).flatMap(({ choice }) => choice.modules ?? [])
    for (const name of [...(plugin.modules ?? []), ...extra]) {
      modules.push(name)
      copy(moduleFile(name), 'amxmodx/modules')
    }
  }
  if (plugins.includes('war3ft')) {
    copy('war3FT.txt', 'amxmodx/data/lang')
    fs.copyFileSync(path.join(bundle, 'wc3.css'), path.join(root, 'cstrike/wc3.css'))
    const target = path.join(addons, 'amxmodx/configs/war3ft')
    fs.mkdirSync(path.join(target, 'disable'), { recursive: true })
    const cvars = choiceCvars(fromCatalog('war3ft'), options)
    for (const file of war3Configs) {
      const text = fs.readFileSync(path.join(bundle, 'war3ft', file), 'utf8')
      fs.writeFileSync(path.join(target, file), file === 'war3FT.cfg' ? war3Config(text, cvars) : text)
    }
  }
  // Plugin lists from an earlier launch would load their plugins again.
  for (const file of fs.readdirSync(path.join(addons, 'amxmodx/configs'))) {
    if (/^plugins-.+\.ini$/i.test(file)) fs.rmSync(path.join(addons, 'amxmodx/configs', file))
  }
  if (plugins.includes('zombie_plague')) {
    modules.push(...zombie.modules)
    for (const name of zombie.modules) copy(moduleFile(name), 'amxmodx/modules')
    const leftOut = pluginSettings(fromCatalog('zombie_plague'), options).flatMap(({ choice }) => choice.without ?? [])
    zombie.install(root, bundle, leftOut)
  }
  writeAmxxConfig(root, rules, amxx, localAdmin)
  const files = plugins.filter(id => !packs.has(id)).map(id => id + '.amxx')
  // The placement editor, for development, shows the advertisement plugin's pictures.
  if (editor) files.push(advertEditorPlugin)
  for (const file of files) copy(file, 'amxmodx/plugins')
  // Warmup releases the first live round before map rotation sees its HLTV event.
  const core = [rulesPlugin, bloodPlugin, botsPlugin]
  if (warmup(plugins)) core.push(warmupPlugin)
  writeMapList(installed, maps)
  return writeLists(installed, {
    library: path.posix.relative('cstrike', gameLibrary),
    modules,
    plugins: [...core, mapChangePlugin, smokePlugin, ...files],
    core: ['csstats addons/amxmodx/data/csstats.dat', 'csstats_score addons/amxmodx/data/csstats.amxx']
  })
}
