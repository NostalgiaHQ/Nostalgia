// What OpenArena does for a server while it runs: the console lines that apply settings saved meanwhile, the maps it may
// change to, the rotation, and how long each player has been on. The driver passes these to main/server.ts, which runs
// the process and asks.
import type { Player, ServerState } from '../../shared/types.ts'
import type { GameRun, RunTools } from '../driver.ts'
import type { BotNotes } from '../idtech3/bots.ts'
import type { AdminDesk } from '../idtech3/desk.ts'
import { type Seen, sinceSeen } from '../idtech3/roster.ts'
import { READ_PASSWORD } from '../password-file.ts'
import { announceThenChange, type Announced, type Due } from '../rotation.ts'
import { fill } from './bots.ts'
import { captureLimit, checkData, type OpenArenaLaunch } from './launch.ts'
import { mapsFor } from './maps.ts'
import type { OpenArenaSettings } from './settings.ts'

/** What OpenArena remembers about a running server. */
export type OpenArenaNotes = Announced &
  BotNotes &
  Seen & {
    /** Who its admins are and what they do. */
    desk?: AdminDesk
  }

export type OpenArenaRun = GameRun<OpenArenaSettings, OpenArenaNotes>

export function begin({ desk }: Pick<OpenArenaLaunch, 'args' | 'desk'>): OpenArenaNotes {
  desk?.start()
  return { seen: new Map(), clients: new Map(), desk }
}

/** The limits as the console has them. */
const limitsOf = ({ limits, mode }: Pick<OpenArenaSettings, 'limits' | 'mode'>): Record<string, number> => ({
  fraglimit: limits.frags,
  timelimit: limits.minutes,
  capturelimit: captureLimit(limits, mode)
})

/**
 * The name, the password and the limits reach a running server at once, and the bots as it next answers (online); its
 * mode is read only as it starts.
 */
export function configure(run: OpenArenaRun, next: OpenArenaSettings, rotationChanged: boolean): string[] {
  const { settings, notes } = run
  const lines = settings.name === next.name ? [] : [`set sv_hostname "${next.name}"`]
  if (settings.joinPassword !== next.joinPassword) lines.push(READ_PASSWORD)
  const before = limitsOf(settings)
  for (const [name, value] of Object.entries(limitsOf({ limits: next.limits, mode: settings.mode })))
    if (before[name] !== value) lines.push(`set ${name} ${value}`)
  if (rotationChanged) notes.announced = undefined
  if (JSON.stringify(settings.bots) !== JSON.stringify(next.bots)) notes.asked = undefined
  return lines
}

export function changeMap({ settings }: OpenArenaRun, map: string): string {
  if (!mapsFor(settings.mode).includes(map)) throw Error('Choose a map this server offers.')
  checkData(settings.folder)
  return 'map ' + map
}

export const commands = (): string[] => ['status', 'serverinfo']

export function mapChanged(run: OpenArenaRun): void {
  run.notes.announced = undefined
}

/**
 * The players with the time since each was first seen. Bots come and go here, as the server has just answered: it isn't
 * busy loading a map.
 */
export function online(run: OpenArenaRun, players: Player[] | undefined, now = Date.now()): Partial<ServerState> {
  const roster = sinceSeen(run.notes, players ?? [], now)
  if (players) for (const line of fill(run)) run.link?.send(line)
  const { desk } = run.notes
  if (!desk) return { roster }
  if (run.map) desk.on(run.map)
  return { roster: desk.roster(roster), adminsChanged: desk.changedAt() }
}

/** Carries out the rotation. The game's own limits only start the map again. */
export const rotate = (run: OpenArenaRun, due: Due, tools: RunTools, now = Date.now()): void =>
  announceThenChange(run, due, () => checkData(run.settings.folder), tools, now)
