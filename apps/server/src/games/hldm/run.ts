// What Half-Life Deathmatch does for a server while it runs: the console lines that apply settings saved meanwhile, the
// maps it may change to, the map the game itself goes to when a match ends, and the rotation. The driver passes these to
// main/server.ts, which runs the process and asks.
import type { Player, ServerState } from '../../shared/types.ts'
import type { GameRun, RunTools } from '../driver.ts'
import { announceThenChange, type Announced, type Due } from '../rotation.ts'
import { checkData, cycleFile } from './launch.ts'
import { ALL_MAPS } from './maps.ts'
import { ruleCvars } from './options.ts'
import type { HldmSettings } from './settings.ts'

/** What Half-Life Deathmatch remembers about a running server. */
export type HldmNotes = Announced & {
  /** The map the game was told to go to as a match ends. */
  after?: string
}

export type HldmRun = GameRun<HldmSettings, HldmNotes>

export const begin = (): HldmNotes => ({})

/** The name and the rules reach a running server at once; its mode is read only as it starts. */
export function configure(run: HldmRun, next: HldmSettings, rotationChanged: boolean): string[] {
  const before = new Set(ruleCvars(run.settings.rules))
  if (rotationChanged) run.notes.announced = undefined
  return [
    ...(run.settings.name === next.name ? [] : [`hostname "${next.name}"`]),
    ...ruleCvars(next.rules).filter(line => !before.has(line))
  ]
}

export function changeMap(run: HldmRun, map: string): string {
  if (!ALL_MAPS.includes(map)) throw Error('Choose a map this server offers.')
  checkData(run.settings.folder, map)
  return 'changelevel ' + map
}

export const commands = (): string[] => ['status']

export function mapChanged(run: HldmRun): void {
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
  return { roster: players }
}

/** Carries out the rotation. A match that ends at its limits before the map's time is up goes to the same next map. */
export function rotate(run: HldmRun, due: Due, tools: RunTools, now = Date.now()): void {
  goToAfter(run, due.next)
  announceThenChange(run, due, map => checkData(run.settings.folder, map), tools, now)
}
