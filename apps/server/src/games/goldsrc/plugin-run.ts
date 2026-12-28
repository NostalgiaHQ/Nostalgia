// What AMX Mod X and Nostalgia Server's plugins say while a GoldSrc server runs, and what they are told: which plugins
// started, a new game an admin began, the players' roles, and the host's own admin actions. A game's run.ts keeps these
// notes among its own and calls these from its hooks.
import type { CommonSettings, Player, ServerState } from '../../shared/types.ts'
import type { Server } from '../../main/server.ts'
import type { GameRun, RunTools } from '../driver.ts'
import { changedAt, readPlayers, withRoles } from './admins.ts'
import type { Mod } from './query.ts'
import type { AmxxSettings } from './settings.ts'

/** What nostalgia_admin.sma prints when an admin starts a new game on the map. */
export const NEW_GAME_LINE = '[Nostalgia] New game'

/** What a game remembers of its plugins while a server runs. */
export type PluginNotes = {
  /** The plugins that said they are ready on this map. */
  readyPlugins: Set<string>
  amxxLoaded?: boolean
  /** The local-admin switch, changed while the admin plugin couldn't be told; sent once it can. */
  localAdmin?: boolean
}

export type PluginRun = GameRun<CommonSettings & { amxx?: AmxxSettings }, PluginNotes>

/** The line each plugin prints once it is ready, and the plugin's id. */
export type ReadyLines = ReadonlyMap<string, string>

/** Takes in one line of the console. A new game starts the map's clock again. Returns the plugin the line says is ready. */
export function heardPlugins(run: PluginRun, text: string, ready: ReadyLines): string | undefined {
  const { notes } = run
  if (text.startsWith('[Nostalgia] AMX Mod X core loaded')) notes.amxxLoaded = true
  if (text.includes('-------- Mapchange to ')) notes.readyPlugins.clear()
  if (text === NEW_GAME_LINE) run.mapSince = Date.now()
  const plugin = ready.get(text)
  if (plugin) notes.readyPlugins.add(plugin)
  return plugin
}

/** The commands a host may type about the plugins. */
export const pluginCommands = (run: PluginRun): string[] =>
  run.settings.amxx?.enabled ? ['meta list', 'amxx version', 'amxx plugins', 'amxx modules'] : []

/** Lists the plugins in the console on each new map, or says that AMX Mod X never started. */
export function listPlugins(run: PluginRun, tools: RunTools): void {
  if (!run.settings.amxx?.enabled) return
  if (run.notes.amxxLoaded) run.link?.send('amxx plugins')
  else tools.log('AMX Mod X did not confirm startup. Check the console output.', 'error')
}

/** The players with each one's user ID and role, which plugins haven't said they started, and the admins' last change. */
export function pluginState(
  run: PluginRun,
  players: Player[] | undefined,
  mod: Mod,
  ready: ReadyLines
): Partial<ServerState> {
  const admin = run.settings.amxx?.enabled && run.root ? run.root : undefined
  return {
    roster: admin && players ? withRoles(players, readPlayers(admin, mod)) : players,
    amxxLoaded: !!run.notes.amxxLoaded,
    unconfirmed: [...ready.values()].filter(
      id => run.settings.amxx?.plugins.includes(id) && !run.notes.readyPlugins.has(id)
    ),
    ...(admin ? { adminsChanged: changedAt(admin, mod) } : {})
  }
}

/** Tells the admin plugin the local-admin switch that waited for it. */
export function tellLocalAdmin(run: PluginRun): void {
  const { notes } = run
  if (notes.localAdmin === undefined || !run.link || !notes.amxxLoaded) return
  run.link.send(`oa_local ${notes.localAdmin ? 1 : 0}`)
  notes.localAdmin = undefined
}

/** The run of a server whose game has plugins, with its notes. */
const own = (server: Server): PluginRun | undefined =>
  server.run && 'amxx' in server.run.settings ? (server.run as PluginRun) : undefined

/** Sends one of the admin plugin's console commands. It answers in the console and in its files. */
export function adminCommand(server: Server, line: string): void {
  const link = server.console()
  const run = own(server)
  if (!run?.settings.amxx?.enabled || !run.notes.amxxLoaded) throw Error("AMX Mod X isn't running on this server.")
  link.send(line)
}

/** Tells the admin plugin whether players on this computer are admins: now, or once the server answers again. */
export function setLocalAdmin(server: Server, on: boolean): void {
  const run = own(server)
  if (!run?.settings.amxx?.enabled) return
  run.notes.localAdmin = on
  if (server.state.status === 'Online') tellLocalAdmin(run)
}
