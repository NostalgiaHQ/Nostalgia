// The container's own calls: its list of servers, as POST api/<name> at the container's root, and its news as
// Server-Sent Events at api/events (src/web/http.ts). One server's calls are web-api.ts's.
import type { GameId } from '../../shared/games.ts'
import type { Fleet, FleetServer, GameProgress } from '../../shared/types.ts'
import { UPLOAD_PATH } from '../../shared/upload.ts'
import { watchAccess } from '../admin-api.ts'
import { fleetApi, type FleetNews, setFleetCalls } from '../fleet/api.ts'
import { type Part, Refused } from '../fleet/upload.ts'
import { pageRoot } from '../page-root.ts'
import { post } from '../web-api.ts'
import { openStream } from '../web-stream.ts'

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

/** Sends the calls about the list to the container. */
export const callContainer = (): void => setFleetCalls((name, arg) => post(`${pageRoot()}api/${name}`, arg), uploadPart)

/** Listens to the list's news. After a break the whole list is asked for again, since news may have been missed. */
export function listen(news: FleetNews): void {
  openStream(`${pageRoot()}api/events`, {
    topics: {
      servers: data => news.servers(data as FleetServer[]),
      refresh: data => news.refresh(data as Fleet),
      progress: data => news.progress(data as GameProgress)
    },
    again: () =>
      void fleetApi()
        .servers()
        .then(news.refresh, () => undefined),
    connected: watchAccess
  })
}
