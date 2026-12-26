// The container's own calls: its list of servers, as POST api/<name> at the container's root, and its news as
// Server-Sent Events at api/events (src/web/http.ts). One server's calls are web-api.ts's.
import type {
  Fleet,
  FleetServer,
  GameDownload,
  GameProgress,
  NewServer,
  SteamPassword,
  Updates
} from '../../shared/types.ts'
import type { GameId } from '../../shared/games.ts'
import { UPLOAD_PATH } from '../../shared/upload.ts'
import { watchAccess } from '../admin-api.ts'
import { pageRoot } from '../page-root.ts'
import { post } from '../web-api.ts'
import { openStream } from '../web-stream.ts'
import { type Part, Refused } from './upload.ts'

const call = <T>(name: string, arg?: unknown): Promise<T> => post<T>(`${pageRoot()}api/${name}`, arg)

/** Sends a part of a game's main file. An ended session reloads the page, as for every call. */
async function uploadPart(
  game: GameId,
  { id, at, size, data }: Part,
  signal: AbortSignal
): Promise<{ received: number }> {
  const query = new URLSearchParams({ game, id, at: String(at), size: String(size) })
  const response = await fetch(`${pageRoot()}${UPLOAD_PATH.slice(1)}?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: data,
    signal
  })
  if (response.status === 401) location.reload()
  if (response.status === 413)
    throw new Refused('A proxy in front of this page refuses uploads. Open the page at the container’s own address.')
  const { result, error } = (await response.json()) as { result?: { received: number }; error?: string }
  // The container's word on the file comes with 200. Anything else is a part that got lost.
  if (response.ok && error) throw new Refused(error)
  if (!result) throw Error(error ?? `HTTP ${response.status}`)
  return result
}

export const fleetApi = {
  servers: () => call<Fleet>('servers'),
  add: (server: NewServer) => call<Fleet>('addServer', server),
  remove: (id: number) => call<Fleet>('removeServer', id),
  /** Downloads the free patch a game's full version needs. */
  patchGame: (download: GameDownload) => call<Fleet>('patchGame', download),
  cancelUpload: (game: GameId, id: string) => call<Fleet>('cancelUpload', { game, id }),
  upload: uploadPart,
  /** Signs in to Steam for a game's full version: with a QR code, or with a name and password. */
  steamQr: (game: GameId) => call<Fleet>('steamQr', game),
  steamPassword: (account: SteamPassword) => call<Fleet>('steamPassword', account),
  steamCode: (game: GameId, code: string) => call<Fleet>('steamCode', { game, code }),
  steamStop: (game: GameId) => call<Fleet>('steamStop', game),
  restartStale: (game: GameId) => call<Fleet>('restartStale', game),
  refreshMaps: () => call<Fleet>('refreshMaps'),
  downloadGame: (download: GameDownload) => call<Fleet>('downloadGame', download),
  checkUpdates: () => call<Updates>('checkUpdates'),
  seenUpdates: () => call<Updates>('seenUpdates')
}

export type FleetNews = {
  /** The servers, when one starts, stops, fills up or changes. */
  servers(servers: FleetServer[]): void
  /** The whole list, after a change to it, the game data or the version check, and after a reconnect. */
  refresh(fleet: Fleet): void
  /** The progress of a download of a game's files. */
  progress(news: GameProgress): void
}

/** Listens to the list's news. After a break the whole list is asked for again, since news may have been missed. */
export function listen(news: FleetNews): void {
  openStream(`${pageRoot()}api/events`, {
    topics: {
      servers: data => news.servers(data as FleetServer[]),
      refresh: data => news.refresh(data as Fleet),
      progress: data => news.progress(data as GameProgress)
    },
    again: () => void fleetApi.servers().then(news.refresh, () => undefined),
    connected: watchAccess
  })
}
