// What crosses between the desktop app's window and its main process: calls about one of its servers, calls about the
// list of them, and the news of both. The Docker page has the same calls over HTTP (web/http.ts).
import type { Fleet, FleetServer, fleetChannels, GameProgress, NostalgiaApi, UploadPart } from './types.ts'
import type { channels } from './types.ts'
import type { GameId } from './games.ts'

export type ServerCall = { id: number; name: (typeof channels)[number]; arg?: unknown }
/** `uploadPart` takes a part of a game's main file, which the Docker page sends to an address of its own. */
export type FleetCall = { name: (typeof fleetChannels)[number] | 'uploadPart'; arg?: unknown }
export type DesktopUpload = UploadPart & { game: GameId }

/** The news a server's page hears. */
export const serverTopics = ['state', 'log', 'chat', 'progress', 'refresh'] as const
export type ServerTopic = (typeof serverTopics)[number]
export type ServerNews = { id: number; topic: ServerTopic; data: unknown }
export type FleetNewsItem =
  | { topic: 'servers'; data: FleetServer[] }
  | { topic: 'refresh'; data: Fleet }
  | { topic: 'progress'; data: GameProgress }

/** What the preload script gives the page, as `window.nostalgiaDesktop`. */
export type DesktopBridge = Pick<NostalgiaApi, 'mac' | 'hide'> & {
  server(call: ServerCall): Promise<unknown>
  fleet(call: FleetCall): Promise<unknown>
  onServer(callback: (news: ServerNews) => void): void
  onFleet(callback: (news: FleetNewsItem) => void): void
}
