// The desktop app's calls, over the bridge its preload script exposes (src/preload/preload.ts): those about the server
// the window shows as `window.nostalgia`, and those about the list of servers for its shared parts (fleet/).
import type { FleetCall } from '../../shared/desktop.ts'
import { channels, type Fleet, type NostalgiaApi, type Snapshot } from '../../shared/types.ts'
import { type FleetNews, setFleetCalls } from '../fleet/api.ts'
import { createTarget } from '../server-target.ts'

const bridge = window.nostalgiaDesktop
const target = createTarget()

export const desktopApi = {
  mac: bridge.mac,
  web: false,
  ...Object.fromEntries(
    channels.map(name => [name, (arg?: unknown) => target.call(id => bridge.server({ id, name, arg }))])
  ),
  hide: bridge.hide,
  // Players join from the site or their own game.
  playPage: async () => null,
  ...target.listening
} as unknown as NostalgiaApi

/** Points the calls and the news at a server, and returns its snapshot. */
export function connect(id: number): Promise<Snapshot> {
  target.point(id)
  return desktopApi.snapshot()
}

const fleetCall = <T>(name: FleetCall['name'], arg?: unknown): Promise<T> => bridge.fleet({ name, arg }) as Promise<T>

/** Sends the calls about the list to the main process. */
export const callApp = (): void =>
  setFleetCalls(fleetCall, async (game, { id, at, size, data }, signal) => {
    signal.throwIfAborted()
    return fleetCall('uploadPart', { game, id, at, size, data: new Uint8Array(await data.arrayBuffer()) })
  })

/** Listens to the news of the servers and of their list. */
export function listen(news: FleetNews): void {
  bridge.onServer(({ id, topic, data }) => target.news(id, topic, data))
  bridge.onFleet(item => {
    if (item.topic === 'servers') news.servers(item.data)
    else if (item.topic === 'refresh') news.refresh(item.data satisfies Fleet)
    else news.progress(item.data)
  })
}
