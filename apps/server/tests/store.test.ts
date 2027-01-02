import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fleetStore from '../src/renderer/fleet/store.ts'
import * as store from '../src/renderer/store.ts'
import { setupView } from '../src/renderer/setup-view.ts'
import { GAMES } from '../src/shared/games.ts'
import type { Fleet, FleetServer, Snapshot } from '../src/shared/types.ts'

const server = (game: Snapshot['game']) =>
  ({
    game,
    installed: true,
    gameData: { found: false, steam: true, downloading: false },
    logs: [],
    chat: []
  }) as unknown as Snapshot

test("another server's page starts without the last one's download, so its own can be started", () => {
  const drawn: unknown[] = []
  store.apply(server('cs16'))
  store.setProgress({ stage: 'verifying update', done: 44, total: 100 })
  store.subscribe(() => drawn.push(store.currentProgress()))

  // The same server's news leaves its download alone.
  store.apply(server('cs16'))
  assert.equal(store.currentProgress()?.done, 44)

  store.show(server('quake3'))
  assert.equal(store.currentProgress(), null)
  assert.equal(drawn.at(-1), null, 'nothing is drawn with it')
  const { installed, gameData, game } = store.current()
  const view = setupView(
    { installed, gameData, folder: '/data/quake3', files: GAMES[game].files },
    { web: true, progress: store.currentProgress() }
  )
  assert.equal(view.download, true)
  assert.doesNotMatch(view.note, /verifying/i)
})

test('a server that sends the same state again has nothing drawn again', () => {
  const online = (players: number) => ({ status: 'Online' as const, map: 'de_dust2', players, roster: [] })
  store.show(server('cs16'))
  let drawn = 0
  store.subscribe(() => drawn++)
  store.setState(online(0))
  store.setState(online(0))
  assert.equal(drawn, 1)
  store.setState(online(1))
  assert.equal(drawn, 2)
  assert.equal(store.current().state.players, 1)
})

test('the list of servers is drawn again only when one changed', () => {
  const servers = (players: number) => [{ id: 1, name: 'Mine', players }] as unknown as FleetServer[]
  fleetStore.start({ servers: servers(0) } as unknown as Fleet, 1)
  let drawn = 0
  fleetStore.subscribe(() => drawn++)
  fleetStore.setServers(servers(0))
  assert.equal(drawn, 0)
  fleetStore.setServers(servers(2))
  assert.equal(drawn, 1)
  assert.equal(fleetStore.server(1)?.players, 2)
})
