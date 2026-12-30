import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/store.ts'
import { setupView } from '../src/renderer/setup-view.ts'
import { GAMES } from '../src/shared/games.ts'
import type { Snapshot } from '../src/shared/types.ts'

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
