// The tray's menu (src/main/tray-menu.ts), for one server and for several.
import assert from 'node:assert/strict'
import test from 'node:test'
import { type TrayItem, trayMenu } from '../src/main/tray-menu.ts'
import type { FleetServer } from '../src/shared/types.ts'

const server = (id: number, extra: Partial<FleetServer> = {}): FleetServer => ({
  id,
  name: `Server ${id}`,
  game: 'cs16',
  mode: 'classic',
  map: 'de_dust2',
  port: 27014 + id,
  slots: 22,
  status: 'Offline',
  players: 0,
  bots: 0,
  listed: false,
  ready: true,
  ...extra
})
const ids = (items: readonly TrayItem[]): string[] =>
  items.flatMap(item => (item === 'separator' ? [] : item.items ? ids(item.items) : item.action ? [item.id] : []))
const online = { status: 'Online', players: 3 } as const

test('one server has the menu to itself: how it stands, and what can be done with it now', () => {
  const { tooltip, items } = trayMenu([server(1, online)])
  assert.equal(tooltip, 'Nostalgia Server · Server 1\nOnline · de_dust2 · 3/22 players')
  assert.deepEqual(items[1], { label: 'Online · de_dust2 · 3/22 players' })
  assert.deepEqual(ids(items), ['show', 'copy', 'stop', 'quit'])
  assert.deepEqual(ids(trayMenu([server(1)]).items), ['show', 'start', 'quit'])
  assert.deepEqual(ids(trayMenu([server(1, { ready: false })]).items), ['show', 'quit'], 'it has no files to start on')
  assert.deepEqual(ids(trayMenu([server(1, { status: 'Starting' })]).items), ['show', 'copy', 'quit'])
  const installing = trayMenu([server(1, { ready: false, installing: true })])
  assert.deepEqual(installing.items[1], { label: 'Installing engine…' })
})

test('several servers have a line each, with their own actions under it', () => {
  const { tooltip, items } = trayMenu([server(1, online), server(4), server(5, { ready: false })])
  assert.equal(tooltip, 'Nostalgia Server\n1 of 3 servers online · 3 players')
  assert.deepEqual(ids(items), ['show', 'copy-1', 'stop-1', 'start-4', 'quit'])
  const line = items.find(item => item !== 'separator' && item.label.startsWith('Server 4'))
  assert.deepEqual(line, {
    label: 'Server 4 · Offline',
    items: [{ label: 'Start server', id: 'start-4', action: { do: 'start', server: 4 } }]
  })
  assert.ok(items.some(item => item !== 'separator' && item.label === 'Server 5 · Offline' && !item.items))
  assert.match(trayMenu([server(1), server(2)]).tooltip, /2 servers, none online/)
})
