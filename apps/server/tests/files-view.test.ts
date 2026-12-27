// The Game files page (src/renderer/fleet/files-view.ts, engines-view.ts): what each game's row says and offers.
import assert from 'node:assert/strict'
import test from 'node:test'
import { enginesView } from '../src/renderer/fleet/engines-view.ts'
import { type FilesAction, gameDataView, restartView } from '../src/renderer/fleet/files-view.ts'
import { type Game, GAMES } from '../src/shared/games.ts'
import type { FullGame, Progress, SharedFiles, SteamState } from '../src/shared/types.ts'

const cs16 = GAMES.cs16 as Game
const quake3 = GAMES.quake3 as Game
const MB = 1024 * 1024

test("the game data's row says whether it's here, on its way or missing, in the game's words", () => {
  const found: SharedFiles = { found: true, steam: true, downloading: false, folder: '/data/game' }
  assert.deepEqual(gameDataView(cs16, found), {
    tone: 'ok',
    text: 'Installed. Every Counter-Strike 1.6 server uses them.',
    buttons: []
  })
  const missing = { ...found, found: false }
  assert.deepEqual(gameDataView(cs16, missing), {
    tone: 'missing',
    text: 'About 600 MB from Valve, downloaded once for every server.',
    buttons: [{ action: 'download', label: cs16.files.download.label }]
  })
  const progress = { stage: 'downloading', done: 300 * MB, total: 600 * MB }
  const busy = gameDataView(cs16, { ...missing, downloading: true }, { progress })
  assert.deepEqual([busy.tone, busy.buttons, busy.share], ['busy', [], 50])
  assert.equal(gameDataView(cs16, { ...missing, downloading: true }).text, 'Starting Steam…')
  assert.equal(gameDataView(cs16, missing, { asked: true }).text, 'Starting Steam…', 'before the container says so')
  const noSteam = gameDataView(cs16, { ...missing, steam: false })
  assert.deepEqual(noSteam.buttons, [])
  assert.equal(noSteam.text, 'Mount a folder that holds valve and cstrike at /data/game, then reload.')
  // Another game says its own.
  const other = {
    name: 'Another Game',
    files: {
      own: 'its pak files',
      engine: 'Its engine.',
      download: { label: 'Download', text: 'A free download.', starting: 'Starting…' }
    }
  }
  assert.equal(gameDataView(other, missing).text, 'A free download.')
  assert.equal(gameDataView(other, { ...missing, downloading: true }).text, 'Starting…')
  assert.match(gameDataView(other, found).text, /Every Another Game server/)
})

test('on the desktop the host chooses the folder of a game it has itself', () => {
  const chosen: SharedFiles = { found: false, steam: false, downloading: false, folder: '', chosen: true }
  assert.deepEqual(gameDataView(cs16, chosen), {
    tone: 'missing',
    text: 'Choose a folder that holds valve and cstrike.',
    buttons: [{ action: 'folder', label: 'Choose folder' }]
  })
  assert.deepEqual(gameDataView(cs16, { ...chosen, found: true, folder: '/games/hl' }), {
    tone: 'ok',
    text: '/games/hl',
    buttons: [{ action: 'folder', label: 'Change folder' }]
  })
})

test("a game's engines are installed and updated together, except where a server runs", () => {
  const all = { missing: 0, outdated: 0, waiting: 0, installing: false }
  assert.deepEqual(enginesView(quake3, all, { count: 0 }), { text: 'Comes with your first Quake III Arena server.' })
  assert.deepEqual(enginesView(quake3, all, { count: 2 }), { text: quake3.files.engine })
  const missing = { ...all, missing: 1 }
  assert.deepEqual(enginesView(cs16, missing, { count: 2 }).button, { label: 'Install engine', disabled: false })
  assert.deepEqual(enginesView(cs16, { ...missing, installing: true }, { count: 2 }).button, {
    label: 'Installing…',
    disabled: true
  })
  const old = { ...all, outdated: 2 }
  assert.deepEqual(enginesView(cs16, old, { count: 2 }).button, { label: 'Update engine', disabled: false })
  assert.equal(enginesView(cs16, old, { count: 2, asked: true }).button?.label, 'Updating…')
  assert.equal(
    enginesView(cs16, { ...old, waiting: 1 }, { count: 2 }).button?.disabled,
    false,
    'one can be updated now'
  )
  const stuck = enginesView(cs16, { ...old, waiting: 2 }, { count: 2 })
  assert.equal(stuck.button?.disabled, true)
  assert.match(stuck.text, /Stop the servers to install it/)
})

test('a game with a full version offers it from the start, and says how far the container is with it', () => {
  const files = (step: FullGame['step'], found: boolean, extra: Partial<SharedFiles> = {}): SharedFiles => ({
    found,
    steam: true,
    downloading: false,
    folder: '/data/quake3',
    fullGame: { step, busy: false },
    ...extra
  })
  const actions = (view: { buttons: { action: FilesAction }[] }) => view.buttons.map(button => button.action)

  assert.deepEqual(actions(gameDataView(quake3, files('none', false))), ['full', 'download'], 'the free one stands out')
  const demo = gameDataView(quake3, files('none', true))
  assert.deepEqual([demo.tone, demo.text, actions(demo)], ['ok', 'The free demo: four maps.', ['full']])

  const upload = { stage: 'uploading', done: 120e6, total: 480e6 }
  const sending = gameDataView(quake3, files('none', true), { upload })
  assert.deepEqual([sending.tone, sending.share, actions(sending)], ['busy', 25, ['stop']])
  assert.match(sending.text, /^Uploading… \d+ of \d+ MB$/)

  const patch = gameDataView(quake3, files('patch', true))
  assert.deepEqual([patch.tone, actions(patch)], ['missing', ['patch']])
  assert.match(patch.text, /^pak0\.pk3 is here\..*1\.32 patch/)
  const patching = gameDataView(quake3, files('patch', true, { fullGame: { step: 'patch', busy: true } }))
  assert.deepEqual([patching.tone, patching.share, actions(patching)], ['busy', 0, []])

  const done = gameDataView(quake3, files('done', true))
  assert.deepEqual([done.tone, done.text, actions(done)], ['ok', 'The full game, with every map.', []])
})

test('a refused file says why, until the next try', () => {
  const files: SharedFiles = {
    found: true,
    steam: true,
    downloading: false,
    folder: '/data/quake3',
    fullGame: { step: 'none', busy: false }
  }
  const problem = 'It is the demo’s pak0.pk3.'
  assert.deepEqual(gameDataView(quake3, files, { problem }), {
    tone: 'bad',
    text: problem,
    buttons: [{ action: 'full', label: 'Try again' }]
  })
  const complete: SharedFiles = { ...files, fullGame: { step: 'done', busy: false } }
  assert.equal(gameDataView(quake3, complete, { problem }).tone, 'ok', 'another page brought it meanwhile')
})

test('servers that started before the full game arrived are counted, with who is on them', () => {
  const server = (stale: boolean, players = 0, game: 'cs16' | 'quake3' = 'quake3') => ({
    game,
    players,
    ...(stale ? { stale: true as const } : {})
  })
  assert.equal(restartView(quake3, [server(false), server(true, 3, 'cs16')]), undefined)
  assert.equal(restartView(cs16, [server(true, 3, 'cs16')]), undefined, 'a game with one version of its files')
  assert.deepEqual(restartView(quake3, [server(true), server(false, 4)]), {
    title: '1 server still runs the demo',
    text: 'It switches to the full game when it restarts.',
    button: 'Restart it'
  })
  assert.deepEqual(restartView(quake3, [server(true, 1), server(true)]), {
    title: '2 servers still run the demo',
    text: 'They switch to the full game when they restart. 1 player is on them now.',
    button: 'Restart both'
  })
  assert.equal(restartView(quake3, [server(true), server(true), server(true)])?.button, 'Restart all 3')
})

test('a full version on its way from Steam shows in the row, on every page', () => {
  const row = (steam: SteamState, progress?: Progress) =>
    gameDataView(
      quake3,
      {
        found: true,
        steam: true,
        downloading: false,
        folder: '/data/quake3',
        fullGame: { step: 'none', busy: false, steam }
      },
      progress ? { progress } : {}
    )
  const actions = (steam: SteamState) => row(steam).buttons.map(button => button.action)
  assert.deepEqual(actions({ step: 'idle' }), ['full'])
  assert.deepEqual(actions({ step: 'qr', rows: ['1'] }), ['steamStop', 'full'], 'the sign-in can be gone on with')
  assert.match(row({ step: 'confirm' }).text, /sign-in to Steam/)
  const loading = row({ step: 'downloading' }, { stage: 'downloading', done: 312e6, total: 505e6 })
  assert.match(loading.text, /^Downloading… \d+ of \d+ MB$/)
  assert.deepEqual([loading.tone, loading.buttons.map(button => button.action)], ['busy', ['steamStop']])
  assert.deepEqual(actions({ step: 'checking' }), [], 'too short to stop')
  const failed = row({ step: 'idle', problem: 'This Steam account doesn’t own Quake III Arena.' })
  assert.deepEqual([failed.tone, failed.buttons[0]?.label], ['bad', 'Try again'])
  assert.match(failed.text, /doesn’t own/)
})
