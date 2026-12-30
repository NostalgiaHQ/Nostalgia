// What Quake III Arena does for a server while it runs: the console lines that apply settings saved meanwhile, the maps
// it may change to, the rotation, and how long each player has been on. The driver passes these to main/server.ts,
// which runs the process and asks.
import type { Player, ServerState } from '../../shared/types.ts'
import type { GameRun, Launch, RunTools } from '../driver.ts'
import { type BotNotes, fill } from './bots.ts'
import { BASE_GAME, editionIn } from './game-folder.ts'
import type { AdminDesk } from './admins.ts'
import { READ_PASSWORD } from '../password-file.ts'
import { checkData, type Quake3Launch } from './launch.ts'
import { mapsFor } from './maps.ts'
import { announceThenChange, type Announced, type Due } from '../rotation.ts'
import type { Edition, Limits, Quake3Settings } from './settings.ts'

/** What Quake III Arena remembers about a running server. */
export type Quake3Notes = Announced &
  BotNotes & {
    /** The files it started with. The full game may arrive in its folder meanwhile: it plays that from its next start. */
    edition: Edition | null
    /** When each player now on the server was first seen, by name: the game doesn't say how long they have played. */
    seen: Map<string, number>
    /** Who its admins are and what they do. */
    desk?: AdminDesk
  }

export type Quake3Run = GameRun<Quake3Settings, Quake3Notes>

/** The edition a server's command line starts it on. */
function editionOf({ args }: Pick<Launch, 'args'>): Edition | null {
  const base = args[args.indexOf('com_basegame') + 1]
  return (['full', 'demo'] as const).find(edition => BASE_GAME[edition] === base) ?? null
}

export function begin(launch: Pick<Quake3Launch, 'args' | 'desk'>): Quake3Notes {
  launch.desk?.start()
  return { edition: editionOf(launch), seen: new Map(), clients: new Map(), desk: launch.desk }
}

/** The edition a server plays: while it runs, the one it started with, and otherwise the one `folder` holds. */
export function editionPlayed(run: GameRun | null, folder: string): Edition | null {
  // A server has no notes until its command line is made.
  const notes = run?.settings.game === 'quake3' ? (run.notes as Quake3Notes | undefined) : undefined
  return notes?.edition ?? editionIn(folder)
}

const LIMIT_VARIABLES: Readonly<Record<keyof Limits, string>> = {
  frags: 'fraglimit',
  minutes: 'timelimit',
  captures: 'capturelimit'
}

/**
 * The name, the password and the limits reach a running server at once, and the bots as it next answers (online); its
 * mode is read only as it starts.
 */
export function configure(run: Quake3Run, next: Quake3Settings, rotationChanged: boolean): string[] {
  const lines = run.settings.name === next.name ? [] : [`set sv_hostname "${next.name}"`]
  if (run.settings.joinPassword !== next.joinPassword) lines.push(READ_PASSWORD)
  for (const key of Object.keys(LIMIT_VARIABLES) as (keyof Limits)[]) {
    if (run.settings.limits[key] !== next.limits[key]) lines.push(`set ${LIMIT_VARIABLES[key]} ${next.limits[key]}`)
  }
  if (rotationChanged) run.notes.announced = undefined
  if (JSON.stringify(run.settings.bots) !== JSON.stringify(next.bots)) run.notes.asked = undefined
  return lines
}

export function changeMap(run: Quake3Run, map: string): string {
  if (!mapsFor(run.settings.mode).includes(map)) throw Error('Choose a map this server offers.')
  checkData(run.settings.folder, map, run.notes.edition)
  return 'map ' + map
}

export const commands = (): string[] => ['status', 'serverinfo']

export function mapChanged(run: Quake3Run): void {
  run.notes.announced = undefined
}

/**
 * The players with the time since each was first seen. Those who left are forgotten. Bots come and go here, as the
 * server has just answered: it isn't busy loading a map.
 */
export function online(run: Quake3Run, players: Player[] | undefined, now = Date.now()): Partial<ServerState> {
  const seen = new Map<string, number>()
  const roster = (players ?? []).map(player => {
    const since = run.notes.seen.get(player.name) ?? now
    seen.set(player.name, since)
    return { ...player, seconds: Math.floor((now - since) / 1000) }
  })
  run.notes.seen = seen
  if (players) for (const line of fill(run)) run.link?.send(line)
  const { desk } = run.notes
  if (!desk) return { roster }
  if (run.map) desk.on(run.map)
  return { roster: desk.roster(roster), adminsChanged: desk.changedAt() }
}

/** Carries out the rotation. The game's own limits only start the map again. */
export function rotate(run: Quake3Run, due: Due, tools: RunTools, now = Date.now()): void {
  announceThenChange(run, due, map => checkData(run.settings.folder, map, run.notes.edition), tools, now)
}
