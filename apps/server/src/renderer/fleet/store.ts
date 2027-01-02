// The page's copy of its host's servers and what they share, with change notifications.
import type { GameId } from '../../shared/games.ts'
import type { PageFiles } from './files-view.ts'
import type { Fleet, FleetServer, GameProgress, Progress, Updates } from '../../shared/types.ts'
import { sameData } from '../same-data.ts'

export type ListData = {
  fleet: Fleet
  /** The progress of each game's files that are downloading. */
  progress: Partial<Record<GameId, Progress>>
  /** What this page itself does about each game's files: a download it asked for, an upload, and what went wrong. */
  files: Partial<Record<GameId, Omit<PageFiles, 'progress'>>>
  /** The server on the stage. */
  selected: number
}
type Listener = (data: ListData) => void

let data: ListData | undefined
const listeners = new Set<Listener>()

export function current(): ListData {
  if (!data) throw Error('Nostalgia Server has not loaded yet.')
  return data
}

function set(next: Partial<ListData>): void {
  data = { ...current(), ...next }
  for (const listener of listeners) listener(data)
}

/** Takes the first answer, and tells every part. */
export function start(fleet: Fleet, selected: number): void {
  data = { fleet, progress: {}, files: {}, selected }
  set({})
}

/** The whole list: after a change to it, the game data or the version check. */
export const setFleet = (fleet: Fleet): void => set({ fleet })
/** The servers alone, as one starts, stops, fills up or changes. They come every 2 seconds, mostly as they were. */
export const setServers = (servers: FleetServer[]): void => {
  if (!sameData(servers, current().fleet.servers)) set({ fleet: { ...current().fleet, servers } })
}
export const setUpdates = (updates: Updates): void => set({ fleet: { ...current().fleet, updates } })
export const setProgress = ({ game, progress }: GameProgress): void =>
  set({ progress: { ...current().progress, [game]: progress ?? undefined } })
export const setFiles = (game: GameId, files: Omit<PageFiles, 'progress'>): void =>
  set({ files: { ...current().files, [game]: files } })
export const setSelected = (selected: number): void => set({ selected })

export function subscribe(listener: Listener): void {
  listeners.add(listener)
}

/** The server with this id now, or undefined once it's gone. */
export const server = (id: number): FleetServer | undefined => current().fleet.servers.find(item => item.id === id)
