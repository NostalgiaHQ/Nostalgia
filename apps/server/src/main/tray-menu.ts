// What the tray's menu says and offers, without Electron, so it is unit tested (tests/tray-menu.test.ts).
import type { FleetServer } from '../shared/types.ts'

/** A press in the menu: on a server, by id, or on the app. */
export type TrayAction = { do: 'show' | 'quit' } | { do: 'start' | 'stop' | 'copy'; server: number }
export type TrayItem =
  | { label: string; action?: undefined; items?: undefined }
  | { label: string; id: string; action: TrayAction; items?: undefined }
  | { label: string; items: TrayItem[]; action?: undefined }
  | 'separator'
export type TrayMenu = { tooltip: string; items: TrayItem[] }

const isRunning = ({ status }: FleetServer): boolean => status !== 'Offline' && status !== 'Failed'
const people = (count: number): string => `${count} ${count === 1 ? 'player' : 'players'}`

/** "Online · de_dust2 · 4/16 players", or how a server that isn't online stands. */
export const serverLine = ({ status, map, players, slots, installing }: FleetServer): string =>
  status === 'Online' ? `Online · ${map} · ${players}/${slots} players` : installing ? 'Installing engine…' : status

/** What can be done with a server from the menu. `suffix` tells several servers' items apart. */
function actions(server: FleetServer, suffix = ''): TrayItem[] {
  const item = (what: 'start' | 'stop' | 'copy', label: string): TrayItem => ({
    label,
    id: what + suffix,
    action: { do: what, server: server.id }
  })
  if (isRunning(server))
    return [
      item('copy', 'Copy server address'),
      ...(server.status === 'Starting' || server.status === 'Stopping' ? [] : [item('stop', 'Stop server')])
    ]
  return server.ready && !server.installing ? [item('start', 'Start server')] : []
}

const SHOW: TrayItem = { label: 'Show Nostalgia Server', id: 'show', action: { do: 'show' } }
const QUIT: TrayItem = { label: 'Quit Nostalgia Server', id: 'quit', action: { do: 'quit' } }

/** The menu for these servers: one server's own, or a line and a submenu for each of several. */
export function trayMenu(servers: readonly FleetServer[]): TrayMenu {
  const [only, ...others] = servers
  if (only && !others.length) {
    const line = serverLine(only)
    return {
      tooltip: `Nostalgia Server · ${only.name}\n${line}`,
      items: [{ label: only.name }, { label: line }, 'separator', SHOW, ...actions(only), 'separator', QUIT]
    }
  }
  const online = servers.filter(server => server.status === 'Online')
  const line = online.length
    ? `${online.length} of ${servers.length} servers online · ${people(online.reduce((sum, { players }) => sum + players, 0))}`
    : `${servers.length} servers, none online`
  return {
    tooltip: `Nostalgia Server\n${line}`,
    items: [
      { label: line },
      'separator',
      SHOW,
      'separator',
      ...servers.map((server): TrayItem => {
        const label = `${server.name} · ${serverLine(server)}`
        const items = actions(server, `-${server.id}`)
        return items.length ? { label, items } : { label }
      }),
      'separator',
      QUIT
    ]
  }
}
