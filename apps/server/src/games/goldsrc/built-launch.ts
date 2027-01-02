// How a server of a game whose library we build starts: the check of its files, its configuration, AMX Mod X with the
// plugins and the bots, and the command line. What sets the game apart is `BuiltLaunch`.
import fs from 'node:fs'
import path from 'node:path'
import type { AdvertStore } from '../../main/advert-store.ts'
import { installed } from '../../main/runtime.ts'
import { MODE_NAMES } from '../../shared/modes.ts'
import type { Plugin } from '../../shared/types.ts'
import type { BotSettings } from '../bots.ts'
import type { Launch } from '../driver.ts'
import { type Addons, inBundle } from './amxx.ts'
import { KILL_SOUNDS } from './announcer.ts'
import type { BuiltSettings } from './built-control.ts'
import { builtFiles, type BuiltPlugins, installBuilt, writeAmxxCfg } from './built-plugins.ts'
import type { GameLibrary } from './game-library.ts'
import { commonConfig, engineProcess, serverArgs, writeJoinPassword } from './launch.ts'
import { prepareLocalAdmin } from './local-host.ts'
import { writeCycles } from './map-cycle.ts'
import type { Mod } from './query.ts'

/** The modules every such server loads: what our plugins for these games use. */
const MODULES = ['engine', 'fakemeta', 'fun', 'hamsandwich'] as const

/** The bots a game has, each game's own (hldm/bots.ts, dod/bots.ts). */
export type BuiltBots = {
  /** Whether this bundle has them. */
  available(bundle: string | null): boolean
  /**
   * Installs them for Metamod to load, whether or not any play, so they can be turned on while the server runs. Returns
   * whether they are there, and throws when they are to play and aren't.
   */
  prepare(root: string, bundle: string, addons: Addons, bots: BotSettings, slots: number): boolean
  /** Whether a server in this engine folder has them. */
  prepared(root: string): boolean
  /** Writes what they read on each new map. */
  writeConfig(root: string, bots: BotSettings, slots: number): void
  /** The same settings for the console of a running server. */
  commands(bots: BotSettings, slots: number): string[]
}

/** What sets one such game's start apart. */
export type BuiltLaunch<S extends BuiltSettings> = {
  mod: Mod
  library: GameLibrary
  catalog: readonly Plugin[]
  /** The bundle's file with the advertisement's spots on its maps. */
  spots: string
  /** Plugins every server runs for the play page, before all others, which no host switches. */
  pagePlugins?: readonly string[]
  /** The plugin that makes a mode, for those the game's own rules don't. */
  modePlugins: Readonly<Partial<Record<S['mode'], string>>>
  /** Files of the bundle some modes need besides, and how they get into the engine folder once AMX Mod X is there. */
  extras?: { files: readonly string[]; install(root: string, bundle: string, settings: S): void }
  bots: BuiltBots
  /** Checks settings from disk or a page (untrusted) and returns a clean copy. */
  validate(data: Record<string, unknown>): S
  /** Checks the game's files are in `folder`, and `map` with them. Throws what is missing. */
  checkData(folder: string, map: string): void
  /** Every map its servers can be saved with. */
  allMaps: readonly string[]
  /** The maps a server with these settings can run now. */
  mapsIn(settings: S): string[]
  /** The rules as the game's own console variables, and those its plugins read. */
  ruleCvars(rules: S['rules'], mode: S['mode']): string[]
  pluginCvars(rules: S['rules'], mode: S['mode']): string[]
  /** What server.cfg has between what every server's has and the rules. */
  config(settings: S): string[]
  /** Other files the game reads in its folder, by name. */
  files?(settings: S): Record<string, string>
  /** What the game must know before it reads server.cfg, as arguments. */
  args?(settings: S): string[]
}

export type BuiltStart<S extends BuiltSettings> = {
  /** The files a bundle needs to run AMX Mod X and the plugins on the game. */
  required(): string[]
  /** Whether this bundle can. */
  available(bundle: string | null): bundle is string
  /**
   * Installs Metamod with AMX Mod X, the plugins and the bots, and returns the engine's arguments that load them, and
   * whether the bots are among them. There are none where plugins are off, as on a system AMX Mod X isn't built for.
   * `maps` are the server's, for the admin plugin and the advertisement, and `pictures` the host's own for the latter.
   */
  prepare(
    root: string,
    bundle: string | null,
    settings: S,
    maps?: readonly string[],
    pictures?: AdvertStore | null
  ): { args: string[]; bots: boolean }
  /** Rewrites the files a running server reads again on each new map, after a save. */
  refresh(root: string, settings: S): void
  /** Checks the settings, prepares the engine folder and returns the command that starts the server. */
  plan(data: unknown, root: string, bundle?: string | null, pictures?: AdvertStore | null): Launch
}

export function builtLaunch<S extends BuiltSettings>(game: BuiltLaunch<S>): BuiltStart<S> {
  const { mod, library, catalog, spots, pagePlugins = [], extras, bots } = game
  const modePlugin = ({ mode }: S): string | undefined => game.modePlugins[mode as S['mode']]
  const plugins: BuiltPlugins = {
    mod,
    library,
    modules: MODULES,
    catalog,
    modePlugins: [...pagePlugins, ...Object.values<string>(game.modePlugins as Record<string, string>)],
    sounds: KILL_SOUNDS,
    spots
  }
  const required = () => [...builtFiles(plugins), ...(extras?.files ?? [])]
  const available = (bundle: string | null): bundle is string => inBundle(bundle, required())

  const writeAmxxConfig = (root: string, settings: S) =>
    writeAmxxCfg(root, plugins, settings, game.pluginCvars(settings.rules, settings.mode))

  /** Writes server.cfg, which the engine reads as each map starts, and the game's other files. */
  function writeConfig(root: string, settings: S): void {
    const folder = path.join(root, mod)
    writeJoinPassword(folder, settings.joinPassword)
    const lines = [
      ...commonConfig(settings),
      ...game.config(settings),
      ...game.ruleCvars(settings.rules, settings.mode),
      ''
    ]
    fs.writeFileSync(path.join(folder, 'server.cfg'), lines.join('\n'))
    for (const [name, text] of Object.entries(game.files?.(settings) ?? {}))
      fs.writeFileSync(path.join(folder, name), text)
  }

  function prepare(
    root: string,
    bundle: string | null,
    settings: S,
    maps: readonly string[] = [],
    pictures: AdvertStore | null = null
  ) {
    const own = modePlugin(settings)
    if (!settings.amxx.enabled) {
      if (own) throw Error(`${MODE_NAMES[settings.mode]} needs AMX Mod X, which this build of Nostalgia Server lacks.`)
      if (settings.bots.enabled) throw Error('Bots need AMX Mod X, which this build of Nostalgia Server lacks.')
      return { args: [], bots: false }
    }
    if (!available(bundle))
      throw Error('Required AMX Mod X files are missing. Reinstall Nostalgia Server or run npm run build:amxx.')
    const load = [...pagePlugins, ...(own ? [own] : []), ...settings.amxx.plugins]
    const { addons, args } = installBuilt(root, bundle, plugins, settings, load, maps, pictures)
    extras?.install(root, bundle, settings)
    writeAmxxConfig(root, settings)
    return { args, bots: bots.prepare(root, bundle, addons, settings.bots, settings.slots) }
  }

  return {
    required,
    available,
    prepare,
    refresh(root, settings) {
      writeConfig(root, settings)
      if (settings.amxx.enabled) writeAmxxConfig(root, settings)
      if (bots.prepared(root)) bots.writeConfig(root, settings.bots, settings.slots)
    },
    plan(data, root, bundle = null, pictures = null) {
      const settings = game.validate((data ?? {}) as Record<string, unknown>)
      const { folder, map, rotate, pool } = settings
      game.checkData(folder, map)
      if (rotate) for (const entry of pool) game.checkData(folder, entry.map)
      if (!installed(root)) throw Error('Install the engine first, under Game files.')
      fs.mkdirSync(path.join(root, mod), { recursive: true })
      library.install(root, bundle)
      writeConfig(root, settings)
      writeCycles(root, mod, game.allMaps)
      const metamod = prepare(root, bundle, settings, game.mapsIn(settings), pictures)
      prepareLocalAdmin(root, mod, metamod.args.length > 0 && settings.localAdmin)
      const { file, env, console } = engineProcess(root)
      return {
        file,
        args: [...metamod.args, ...(game.args?.(settings) ?? []), ...serverArgs(settings, mod)],
        options: { cwd: root, env },
        bots: metamod.bots,
        console
      }
    }
  }
}
