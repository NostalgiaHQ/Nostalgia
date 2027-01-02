// What Counter-Strike 1.6 does for a server while it runs: what it learns from the console's lines (AMX Mod X and its
// plugins loading), the console lines that apply settings saved meanwhile, the maps it may change to, the rotation its
// map change plugin carries out, and what it adds to the server's state. The driver passes these to main/server.ts,
// which runs the process and asks.
import type { Player, ServerState } from '../../shared/types.ts'
import { pluginCvars } from './amxx.ts'
import { extraMaps } from './map-pack.ts'
import { mapsFor } from './maps.ts'
import type { GameRun, Launch, RunTools } from '../driver.ts'
import { botCvars } from './bots.ts'
import { checkData } from './launch.ts'
import { READ_PASSWORD } from '../password-file.ts'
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
import { botsOf, modeOf } from './modes.ts'
import { changes, ruleCvars } from './rules.ts'
import type { Cs16Settings } from './settings.ts'

/** What Counter-Strike remembers about a running server. */
export type Cs16Notes = PluginNotes &
  StatusNotes & {
    /** YaPB loaded with the server, so bot settings reach it live. */
    bots?: boolean
    /** The command already sent for this map, or null while the plugin is unavailable. */
    rotation?: string | null
  }

export type Cs16Run = GameRun<Cs16Settings, Cs16Notes>

/** The notes of a server that starts, or of one a test puts together. */
export const notes = (known: Partial<Cs16Notes> = {}): Cs16Notes => ({ readyPlugins: new Set(), ...known })

export const begin = (launch: Launch): Cs16Notes => notes({ bots: !!launch.bots })

const pluginReady: ReadyLines = new Map([
  ['[Nostalgia] Map change plugin ready', 'nostalgia_mapchange'],
  ['[Nostalgia] Ultimate Sounds 1.7 ready', 'ultimate_sounds'],
  ['[Nostalgia] StatsX ready', 'statsx'],
  ['[Nostalgia] War3FT ready', 'war3ft'],
  ['[Nostalgia] Zombie Plague 5.0.8 ready', 'zombie_plague'],
  ['[Nostalgia] CSDM ready', 'nostalgia_csdm'],
  ['[Nostalgia] GunGame ready', 'nostalgia_gungame'],
  ['[Nostalgia] Tower Defence ready', 'nostalgia_td']
])

export function heard(run: Cs16Run, text: string): boolean {
  const plugin = heardPlugins(run, text, pluginReady)
  // The map's clock started over, or the plugin did: the next answer sends it the deadline.
  if (text === NEW_GAME_LINE || plugin === 'nostalgia_mapchange' || plugin === 'nostalgia_td')
    run.notes.rotation = undefined
  return heardStatus(run, text)
}

export function configure(run: Cs16Run, next: Cs16Settings, rotationChanged: boolean): string[] {
  const lines = run.settings.name === next.name ? [] : [`hostname "${next.name}"`]
  if (run.settings.joinPassword !== next.joinPassword) lines.push(READ_PASSWORD)
  // Each rule reaches the game when it next reads its variable: some at once, others at the next round.
  const cvars = (settings: Cs16Settings) => [
    ...ruleCvars(settings.rules),
    ...(settings.amxx.enabled ? pluginCvars(settings.rules) : []),
    ...(run.notes.bots ? botCvars(botsOf(settings)) : [])
  ]
  lines.push(...changes(cvars(run.settings), cvars(next)))
  if (rotationChanged) {
    // Without arguments the plugin drops the change it was told of; the next answer tells it the new one.
    if (run.notes.rotation) lines.push(modeOf(run.settings) === 'td' ? 'td_next' : 'nostalgia_rotation')
    run.notes.rotation = undefined
  }
  return lines
}

/** sv_downloadurl, from main/downloads.ts; '' leaves downloads to the engine. */
export const downloadFrom = (url: string): string => `sv_downloadurl "${url}"`

export function changeMap(run: Cs16Run, map: string, pack: string | null): string {
  if (!mapsFor(modeOf(run.settings), extraMaps(pack)).includes(map)) throw Error('Choose a map this server offers.')
  checkData(run.settings.folder, map, pack)
  return 'changelevel ' + map
}

export const commands = (run: Cs16Run): string[] => ['status', 'users', ...pluginCommands(run)]

export function mapChanged(run: Cs16Run, tools: RunTools): void {
  listPlugins(run, tools)
  run.notes.rotation = undefined
}

export const online = (run: Cs16Run, players: Player[] | undefined): Partial<ServerState> =>
  pluginState(run, players ?? statusRoster(run), 'cstrike', pluginReady)

export function rotate(
  run: Cs16Run,
  { next, until, players }: { next: string; until: number; players: number },
  pack: string | null,
  tools: RunTools
): void {
  const { notes } = run
  const mode = modeOf(run.settings)
  const deadline = Math.ceil(until / 1000)
  const continuous = mode === 'csdm' || mode === 'gungame'
  // A Tower Defence match is never cut short: its own plugin changes the map once a match has ended.
  const [plugin, command] =
    mode === 'td'
      ? ['nostalgia_td', `td_next ${next} ${deadline}`]
      : ['nostalgia_mapchange', `nostalgia_rotation ${next} ${deadline} ${continuous ? 1 : 0}`]
  if (notes.rotation === command) return
  try {
    if (notes.readyPlugins.has(plugin)) {
      checkData(run.settings.folder, next, pack)
      run.link?.send(command)
      notes.rotation = command
    } else if (Date.now() >= until) {
      // A missing plugin must never turn a live rotation into an unannounced changelevel.
      if (!players) tools.changeMap(next)
      else if (notes.rotation === undefined) {
        tools.log('Rotation paused while players are online. The map change plugin did not start.', 'error')
        notes.rotation = null
      }
    }
  } catch (e) {
    tools.log(e instanceof Error ? e.message : String(e), 'error')
    run.mapSince = Date.now()
  }
}
