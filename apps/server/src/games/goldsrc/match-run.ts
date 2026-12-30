// What a game whose matches end at limits does for a server while it runs: the console lines that apply settings saved
// meanwhile, the maps it may change to, the map the game itself goes to when a match ends, and the rotation. The game's
// driver passes these to main/server.ts, which runs the process and asks.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { CommonSettings } from '../../shared/types.ts'
import type { GameDriver, GameRun, Launch } from '../driver.ts'
import { READ_PASSWORD } from '../password-file.ts'
import { announceThenChange, type Announced } from '../rotation.ts'
import { cycleFile } from './map-cycle.ts'
import {
  heardPlugins,
  listPlugins,
  NEW_GAME_LINE,
  pluginCommands,
  type PluginNotes,
  pluginState,
  type ReadyLines
} from './plugin-run.ts'
import type { Mod } from './query.ts'
import type { PluginSettings } from './settings.ts'
import { heardStatus, statusRoster, type StatusNotes } from './status-roster.ts'

/** What such a game remembers about a running server. */
export type MatchNotes = Announced &
  PluginNotes &
  StatusNotes & {
    /** The map the game was told to go to as a match ends. */
    after?: string
    /** The bots loaded with the server, so their settings reach it live. */
    bots?: boolean
  }

export type MatchSettings = CommonSettings & PluginSettings & { mode: GameMode }

/** What sets one such game apart. */
export type MatchGame<S extends MatchSettings> = {
  mod: Mod
  /** The line each of its plugins prints once it is ready. */
  ready: ReadyLines
  /** Every map its servers can be saved with, each with a cycle of its own (map-cycle.ts). */
  allMaps: readonly string[]
  /** The maps a server with these settings offers. */
  maps(settings: S): readonly string[]
  /** Checks the server has `map`, and throws what is missing. */
  checkData(folder: string, map: string): void
  /** The plugin the server's mode is made by, where the game's own rules don't. */
  modePlugin(settings: S): string | undefined
  /**
   * The rules and the bots as console lines, in the mode and slots of the server that is `running`: it takes new ones
   * only as it starts. `bots` says its bots loaded.
   */
  live(settings: S, running: S, bots: boolean): string[]
}

type Hook = 'heard' | 'configure' | 'commands' | 'mapChanged' | 'online'
export type MatchRun<S extends MatchSettings> = Pick<GameDriver<S, MatchNotes>, Hook> & {
  begin(launch?: Pick<Launch, 'bots'>): MatchNotes
  changeMap(run: GameRun<S, MatchNotes>, map: string): string
  rotate(
    run: GameRun<S, MatchNotes>,
    due: Parameters<GameDriver['rotate']>[1],
    tools: Parameters<GameDriver['rotate']>[3],
    now?: number
  ): void
}

export function matchRun<S extends MatchSettings>(game: MatchGame<S>): MatchRun<S> {
  const { mod, ready, allMaps } = game

  /** Has the game go to `map` when a match ends at its limits. */
  function goToAfter(run: GameRun<S, MatchNotes>, map: string): void {
    if (run.notes.after === map || !run.link) return
    run.link.send('mapcyclefile ' + cycleFile(map))
    run.notes.after = map
  }

  return {
    begin: launch => ({ readyPlugins: new Set(), bots: !!launch?.bots }),
    heard(run, text) {
      heardPlugins(run, text, ready)
      // An admin's new game gives the map its time again, so the next change isn't the one players were told of.
      if (text === NEW_GAME_LINE) run.notes.announced = undefined
      return heardStatus(run, text)
    },
    // The name, the password, the rules and the bots reach a running server at once.
    configure(run, next, rotationChanged) {
      const lines = (settings: S) => game.live(settings, run.settings, !!run.notes.bots)
      const before = new Set(lines(run.settings))
      if (rotationChanged) run.notes.announced = undefined
      return [
        ...(run.settings.name === next.name ? [] : [`hostname "${next.name}"`]),
        ...(run.settings.joinPassword === next.joinPassword ? [] : [READ_PASSWORD]),
        ...lines(next).filter(line => !before.has(line))
      ]
    },
    changeMap(run, map) {
      if (!game.maps(run.settings).includes(map)) throw Error('Choose a map this server offers.')
      game.checkData(run.settings.folder, map)
      return 'changelevel ' + map
    },
    commands: run => ['status', ...pluginCommands(run)],
    mapChanged(run, tools) {
      listPlugins(run, tools)
      const plugin = game.modePlugin(run.settings)
      // Without its plugin the server runs a plain match, which nothing else would tell the host.
      if (plugin && run.notes.amxxLoaded && !run.notes.readyPlugins.has(plugin))
        tools.log(`${MODE_NAMES[run.settings.mode]} did not confirm startup. Check the console output.`, 'error')
      run.notes.announced = undefined
    },
    // A server without a rotation plays its map again when a match ends.
    online(run, players) {
      if (!run.settings.rotate && run.map && allMaps.includes(run.map)) goToAfter(run, run.map)
      return pluginState(run, players ?? statusRoster(run), mod, ready)
    },
    // A match that ends at its limits before the map's time is up goes to the same next map.
    rotate(run, due, tools, now = Date.now()) {
      goToAfter(run, due.next)
      announceThenChange(run, due, map => game.checkData(run.settings.folder, map), tools, now)
    }
  }
}
