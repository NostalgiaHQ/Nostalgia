// A game whose library we build, in the main process: its driver (driver.ts), put together from what every such game
// does as its server starts (built-launch.ts), runs (match-run.ts) and answers its pages (built-control.ts). The game's
// own driver.ts says what sets it apart, `BuiltGame`.
import { install, installed, outdated, updateEngine } from '../../main/runtime.ts'
import { pictureOf } from '../../shared/advert-picture.ts'
import type { GameMode } from '../../shared/modes.ts'
import type { Plugin } from '../../shared/types.ts'
import type { GameDriver } from '../driver.ts'
import type { TeamInfo } from '../game.ts'
import { builtControl, type BuiltSettings } from './built-control.ts'
import { type BuiltLaunch, builtLaunch, type BuiltStart } from './built-launch.ts'
import { logTo, readLog, say } from './chat.ts'
import { type MatchNotes, type MatchRun, matchRun } from './match-run.ts'
import { type ReadyLines, tellLocalAdmin } from './plugin-run.ts'
import { query, queryPlayers } from './query.ts'
import type { steamDownload } from './steam.ts'

/** The lines the plugins every such game has print once they are ready. */
const READY: ReadyLines = new Map([
  ['[Nostalgia] Ultimate Sounds 1.7 ready', 'ultimate_sounds'],
  ['[Nostalgia] Admins ready', 'nostalgia_admin'],
  ['[Nostalgia] Welcome plugin ready', 'welcome'],
  ['[Nostalgia] High ping kicker ready', 'ping_kicker']
])

type Steam = Parameters<typeof steamDownload> extends [unknown, ...infer Rest] ? Rest : never

/** What sets one such game apart. */
export type BuiltGame<S extends BuiltSettings> = BuiltLaunch<S> & {
  /** The game's name in "has no bots for". */
  name: string
  catalog: Plugin[]
  /** Where its host can move players, in any mode. */
  teams: readonly TeamInfo[]
  /** The line each mode's plugin prints once it is ready. */
  ready: ReadyLines
  /** The maps a server with these settings offers. */
  maps(settings: S): readonly string[]
  /** A new server's settings. */
  defaults(mode?: GameMode): S
  /** The folder holds the game's own files. */
  hasData(folder: string): boolean
  /** Its files from Steam, and what a host without SteamCMD is told. */
  steam: { download(...rest: Steam): Promise<void>; missing: string }
}

/** Its driver, and the parts of it: how its server starts, and what it does while it runs. */
export type BuiltServer<S extends BuiltSettings> = BuiltStart<S> & MatchRun<S> & { driver: GameDriver<S, MatchNotes> }

export function builtGame<S extends BuiltSettings>(game: BuiltGame<S>): BuiltServer<S> {
  const { mod, name, library, catalog, spots, teams, steam, bots } = game
  const start = builtLaunch(game)
  const run = matchRun<S>({
    mod,
    ready: new Map([...READY, ...game.ready]),
    allMaps: game.allMaps,
    maps: game.maps,
    checkData: game.checkData,
    modePlugin: ({ mode }) => game.modePlugins[mode as S['mode']],
    live: (settings, { mode, slots }, botsLoaded) => [
      ...game.ruleCvars(settings.rules, mode),
      ...game.pluginCvars(settings.rules, mode),
      ...(botsLoaded ? bots.commands(settings.bots, slots) : [])
    ]
  })
  const driver: GameDriver<S, MatchNotes> = {
    engine: 'Xash3D',
    mod,
    runtime: { installed, outdated, install, update: updateEngine },
    canDownload: tool => !!tool,
    noDownload: steam.missing,
    download: (tool, ...rest) => (tool ? steam.download(tool, ...rest) : Promise.reject(Error(steam.missing))),
    control: host =>
      builtControl<S>(host, {
        mod,
        name,
        library,
        catalog,
        spots,
        teams,
        plan: start.plan,
        mapsIn: game.mapsIn,
        checkData: game.checkData,
        available: start.available,
        botsAvailable: bots.available
      }),
    defaults: game.defaults,
    validate: game.validate,
    refresh: start.refresh,
    pictures: settings => [pictureOf(settings.amxx.options)],
    plan: (data, root, bundle, _pack, pictures) => start.plan(data, root, bundle, pictures),
    query: port => query(port, mod),
    players: queryPlayers,
    hasData: game.hasData,
    begin: run.begin,
    chat: { logTo, heard: (_run, line) => readLog(line), say },
    heard: run.heard,
    configure: run.configure,
    downloadFrom: url => `sv_downloadurl "${url}"`,
    changeMap: (current, map) => run.changeMap(current, map),
    commands: run.commands,
    mapChanged: run.mapChanged,
    online: run.online,
    answered: tellLocalAdmin,
    rotate: (current, due, _pack, tools) => run.rotate(current, due, tools)
  }
  return { ...start, ...run, driver }
}
