// What Half-Life Deathmatch does for a server while it runs: the console lines that apply settings saved meanwhile, the
// maps it may change to, the map the game itself goes to when a match ends, and the rotation. The driver passes these to
// main/server.ts, which runs the process and asks.
import { MODE_NAMES } from '../../shared/modes.ts'
import type { Player, ServerState } from '../../shared/types.ts'
import type { GameRun, Launch, RunTools } from '../driver.ts'
import {
  heardPlugins,
  listPlugins,
  NEW_GAME_LINE,
  pluginCommands,
  type PluginNotes,
  pluginState,
  type ReadyLines
} from '../goldsrc/plugin-run.ts'
import { heardStatus, statusRoster, type StatusNotes } from '../goldsrc/status-roster.ts'
import { READ_PASSWORD } from '../password-file.ts'
import { announceThenChange, type Announced, type Due } from '../rotation.ts'
import { botCommands } from './bots.ts'
import { checkData, cycleFile } from './launch.ts'
import { ALL_MAPS, mapsFor } from './maps.ts'
import { MODE_PLUGINS } from './modes.ts'
import { pluginCvars, ruleCvars } from './options.ts'
import type { HldmSettings } from './settings.ts'

/** What Half-Life Deathmatch remembers about a running server. */
export type HldmNotes = Announced &
  PluginNotes &
  StatusNotes & {
    /** The map the game was told to go to as a match ends. */
    after?: string
    /** The bots loaded with the server, so their settings reach it live. */
    bots?: boolean
  }

export type HldmRun = GameRun<HldmSettings, HldmNotes>

export const begin = (launch?: Pick<Launch, 'bots'>): HldmNotes => ({ readyPlugins: new Set(), bots: !!launch?.bots })

const pluginReady: ReadyLines = new Map([
  ['[Nostalgia] Ultimate Sounds 1.7 ready', 'ultimate_sounds'],
  ['[Nostalgia] Admins ready', 'nostalgia_admin'],
  ['[Nostalgia] Welcome plugin ready', 'welcome'],
  ['[Nostalgia] High ping kicker ready', 'ping_kicker'],
  ['[Nostalgia] Instagib ready', 'nostalgia_instagib'],
  ['[Nostalgia] Last Man Standing ready', 'nostalgia_lastman'],
  ['[Nostalgia] Capture the Flag ready', 'nostalgia_ctf']
])

export function heard(run: HldmRun, text: string): boolean {
  heardPlugins(run, text, pluginReady)
  // An admin's new game gives the map its time again, so the next change isn't the one players were told of.
  if (text === NEW_GAME_LINE) run.notes.announced = undefined
  return heardStatus(run, text)
}

/** The name, the password, the rules and the bots reach a running server at once; its mode is read only as it starts. */
export function configure(run: HldmRun, next: HldmSettings, rotationChanged: boolean): string[] {
  // The slots are the running server's: it takes new ones as it starts.
  const { slots, mode } = run.settings
  const lines = ({ rules, bots }: HldmSettings) => [
    ...ruleCvars(rules, mode),
    ...pluginCvars(rules, mode),
    ...(run.notes.bots ? botCommands(bots, slots) : [])
  ]
  const before = new Set(lines(run.settings))
  if (rotationChanged) run.notes.announced = undefined
  return [
    ...(run.settings.name === next.name ? [] : [`hostname "${next.name}"`]),
    ...(run.settings.joinPassword === next.joinPassword ? [] : [READ_PASSWORD]),
    ...lines(next).filter(line => !before.has(line))
  ]
}

export function changeMap(run: HldmRun, map: string): string {
  if (!mapsFor(run.settings.mode).includes(map)) throw Error('Choose a map this server offers.')
  checkData(run.settings.folder, map)
  return 'changelevel ' + map
}

export const commands = (run: HldmRun): string[] => ['status', ...pluginCommands(run)]

export function mapChanged(run: HldmRun, tools: RunTools): void {
  listPlugins(run, tools)
  const { mode } = run.settings
  const plugin = MODE_PLUGINS[mode]
  // Without its plugin the server runs a plain deathmatch, which nothing else would tell the host.
  if (plugin && run.notes.amxxLoaded && !run.notes.readyPlugins.has(plugin))
    tools.log(`${MODE_NAMES[mode]} did not confirm startup. Check the console output.`, 'error')
  run.notes.announced = undefined
}

/** Has the game go to `map` when a match ends at its limits. */
function goToAfter(run: HldmRun, map: string): void {
  if (run.notes.after === map || !run.link) return
  run.link.send('mapcyclefile ' + cycleFile(map))
  run.notes.after = map
}

/** A server without a rotation plays its map again when a match ends. */
export function online(run: HldmRun, players: Player[] | undefined): Partial<ServerState> {
  if (!run.settings.rotate && run.map && ALL_MAPS.includes(run.map)) goToAfter(run, run.map)
  return pluginState(run, players ?? statusRoster(run), 'valve', pluginReady)
}

/** Carries out the rotation. A match that ends at its limits before the map's time is up goes to the same next map. */
export function rotate(run: HldmRun, due: Due, tools: RunTools, now = Date.now()): void {
  goToAfter(run, due.next)
  announceThenChange(run, due, map => checkData(run.settings.folder, map), tools, now)
}
