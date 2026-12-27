// The calls about the list of servers, which the Docker page makes over HTTP and the desktop app over IPC: each page
// brings its way of making them (setFleetCalls) before its parts start.
import type { GameId } from '../../shared/games.ts'
import type {
  Fleet,
  fleetChannels,
  FleetServer,
  GameDownload,
  GameProgress,
  NewServer,
  SteamPassword,
  Updates
} from '../../shared/types.ts'
import type { Part } from './upload.ts'

type Call = <T>(name: (typeof fleetChannels)[number], arg?: unknown) => Promise<T>
/** Sends a part of a game's main file, and says how much of it is there. */
type Upload = (game: GameId, part: Part, signal: AbortSignal) => Promise<{ received: number }>

const calls = (call: Call, upload: Upload) => ({
  servers: () => call<Fleet>('servers'),
  add: (server: NewServer) => call<Fleet>('addServer', server),
  remove: (id: number) => call<Fleet>('removeServer', id),
  /** Downloads the free patch a game's full version needs. */
  patchGame: (download: GameDownload) => call<Fleet>('patchGame', download),
  cancelUpload: (game: GameId, id: string) => call<Fleet>('cancelUpload', { game, id }),
  upload,
  /** Signs in to Steam for a game's full version: with a QR code, or with a name and password. */
  steamQr: (game: GameId) => call<Fleet>('steamQr', game),
  steamPassword: (account: SteamPassword) => call<Fleet>('steamPassword', account),
  steamCode: (game: GameId, code: string) => call<Fleet>('steamCode', { game, code }),
  steamStop: (game: GameId) => call<Fleet>('steamStop', game),
  restartStale: (game: GameId) => call<Fleet>('restartStale', game),
  refreshMaps: () => call<Fleet>('refreshMaps'),
  downloadGame: (download: GameDownload) => call<Fleet>('downloadGame', download),
  /** Installs or updates a game's engine for the servers that need it. */
  installEngines: (game: GameId) => call<Fleet>('installEngines', game),
  /** Asks the host for the folder with a game's own files. */
  chooseFolder: (game: GameId) => call<Fleet>('chooseFolder', game),
  checkUpdates: () => call<Updates>('checkUpdates'),
  seenUpdates: () => call<Updates>('seenUpdates')
})
export type FleetApi = ReturnType<typeof calls>

let api: FleetApi | undefined

/** Takes the page's way of making the calls. */
export const setFleetCalls = (call: Call, upload: Upload): void => {
  api = calls(call, upload)
}

export function fleetApi(): FleetApi {
  if (!api) throw Error('Nostalgia Server has not loaded yet.')
  return api
}

export type FleetNews = {
  /** The servers, when one starts, stops, fills up or changes. */
  servers(servers: FleetServer[]): void
  /** The whole list, after a change to it, the game data or the version check, and after a reconnect. */
  refresh(fleet: Fleet): void
  /** The progress of a download of a game's files. */
  progress(news: GameProgress): void
}
