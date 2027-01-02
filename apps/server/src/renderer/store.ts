// The renderer's copy of the main process's state, with change notifications.
import type { PluginView } from '../games/goldsrc/settings.ts'
import type { GameId } from '../shared/games.ts'
import type { Progress, ServerState, Snapshot, Updates } from '../shared/types.ts'
import { sameData } from './same-data.ts'

/** A snapshot without its log and its chat, which their sections keep: each game's own, so `game` still tells them apart. */
type Shown<S> = S extends unknown ? Omit<S, 'logs' | 'chat'> : never
export type AppData = Shown<Snapshot>
/** The page's data while it shows a server of one game. */
export type GameData<Id extends GameId> = Extract<AppData, { game: Id }>
type Listener = (data: AppData) => void

let data: AppData | undefined
const listeners = new Set<Listener>()

export function current(): AppData {
  if (!data) throw Error('Nostalgia Server has not loaded yet.')
  return data
}

function emit(): void {
  const value = current()
  for (const listener of listeners) listener(value)
}

/** Takes a full snapshot from the main process (start-up, saves, installs, refreshes). */
export function apply(snapshot: Snapshot): void {
  const { logs: _logs, chat: _chat, ...rest } = snapshot
  data = rest as AppData
  emit()
}

/** The page's data, which must be of a server of `game`: for the parts only that game's servers have. */
export function currentOf<Id extends GameId>(game: Id): GameData<Id> {
  const value = current()
  if (value.game !== game) throw Error('The page shows a server of another game now.')
  return value as GameData<Id>
}

/** The page's data while it shows a server whose game has plugins and admins. */
export type PluginData = Extract<AppData, PluginView>

export const hasPlugins = (value: AppData): value is PluginData => 'amxxAvailable' in value

/** The page's data, which must be of a server with plugins. */
export function currentPlugins(): PluginData {
  const value = current()
  if (!hasPlugins(value)) throw Error('The page shows a server of another game now.')
  return value
}

/** Takes a server state update. A running server sends one every 2 seconds, mostly with nothing new to draw. */
export function setState(state: ServerState): void {
  if (sameData(state, current().state)) return
  data = { ...current(), state }
  emit()
}

/** Takes the version check's answer to a call the window made (checking now, or opening What's new). */
export function setUpdates(updates: Updates): void {
  data = { ...current(), updates }
  emit()
}

let progress: Progress | null = null

/** A running download's progress, or null. */
export const currentProgress = (): Progress | null => progress

/** Takes a download's progress, or null when it ends. */
export function setProgress(value: Progress | null): void {
  progress = value
  emit()
}

/** Takes the first snapshot of another server. A download the last one was waiting for isn't this one's. */
export function show(snapshot: Snapshot): void {
  progress = null
  apply(snapshot)
}

/** Has every part draw itself again, after something outside the snapshot changed. */
export const redraw = (): void => emit()

export function subscribe(listener: Listener): void {
  listeners.add(listener)
}

export const needsSetup = ({ installed, settings, gameData }: AppData): boolean =>
  !installed || !settings.folder || !gameData.found
