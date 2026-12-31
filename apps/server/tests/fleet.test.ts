import assert from 'node:assert/strict'
import { volumeFolder } from '../src/main/game-folders.ts'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { supported } from '../src/games/goldsrc/amxx.ts'
import { defaults } from '../src/main/config.ts'
import { cs16 } from './cs16.ts'
import {
  createFleet,
  editedSettings,
  type FleetOptions,
  freeId,
  LIST_FILE,
  MAX_SERVERS,
  newSettings,
  parseDraft,
  parseList,
  parseRunning,
  serverPaths
} from '../src/main/fleet.ts'
import { createGameData } from '../src/main/game-data.ts'
import { driverOf } from '../src/main/games.ts'
import { ENGINE_ENV, SERVER, SERVER_CODE } from '../src/games/quake3/engine.ts'
import type { downloadGame } from '../src/games/cs16/steam.ts'
import type { Fleet, FleetServer, GameProgress, Progress, ServerStatus } from '../src/shared/types.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-${name}-`))

/** Puts Valve's files where the servers look for them, as a finished download would. */
function gameFiles(folder: string): void {
  for (const file of ['valve/gfx.wad', 'valve/liblist.gam', 'cstrike/liblist.gam']) {
    fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true })
    fs.writeFileSync(path.join(folder, file), '')
  }
}

/** A fleet on a fresh volume, as the Docker image makes it, without AMX Mod X's bundle. */
function fleet(extra: Partial<FleetOptions> = {}) {
  const data = temp('volume')
  const game = path.join(data, 'game')
  const instance = createFleet({
    data,
    folder: () => game,
    webPort: 8080,
    host: { bundle: null, hasTray: false, fixed: { lan: true, listed: false }, install: 'docker' },
    ...extra
  })
  return { data, game, fleet: instance }
}

const draft = { name: 'Nostalgia Zombie', mode: 'classic', port: 27016, slots: 24, from: null } as const
const add = (instance: ReturnType<typeof createFleet>, input: object) =>
  instance.handlers.addServer(input) as Promise<Fleet>

test('server 1 keeps the paths a single server had; each added one gets a folder of its own', () => {
  // Built with this system's separator, as the paths are, so the test reads the same on Windows.
  const at = (...parts: string[]) => path.join('/data', ...parts)
  assert.deepEqual(serverPaths('/data', 1), { root: at('engine-v1'), file: at('server.json') })
  assert.deepEqual(serverPaths('/data', 3), {
    dir: at('servers', '3'),
    root: at('servers', '3', 'engine-v1'),
    file: at('servers', '3', 'server.json')
  })
})

test('the list of servers keeps whole ids from 1 to 8, each once, and falls back to server 1 alone', () => {
  assert.deepEqual(parseList({ servers: [1, 3, 2] }), [1, 3, 2])
  assert.deepEqual(parseList({ servers: [2, 2, 0, 9, 1.5, '4', 5] }), [2, 5])
  for (const broken of [null, {}, { servers: [] }, { servers: 'all' }, []]) assert.deepEqual(parseList(broken), [1])
  assert.deepEqual(parseRunning({ servers: [1, 3, 2], running: [2, 9, '1', 3, 2] }, [1, 3, 2]), [3, 2])
  for (const none of [null, { servers: [1] }, { running: 'all' }]) assert.deepEqual(parseRunning(none, [1]), [])
  assert.equal(freeId([1, 2, 4]), 3)
  assert.equal(freeId([2]), 1)
})

test('a draft from the page needs a name, a mode, a port and players; the settings check the rest', () => {
  assert.deepEqual(parseDraft({ ...draft, extra: true }), {
    name: 'Nostalgia Zombie',
    mode: 'classic',
    port: 27016,
    slots: 24
  })
  assert.throws(() => parseDraft({ ...draft, mode: 'deathmatch' }), /game mode/)
  assert.throws(() => parseDraft({ ...draft, port: '27016' }), /port/)
  assert.throws(() => parseDraft(undefined), /name/)
})

test("a new server starts from the defaults or another's rules, bots and maps, with the mode chosen", () => {
  const base = {
    ...defaults(),
    rules: { ...defaults().rules, friendlyFire: true },
    rotate: true,
    pool: [
      { map: 'de_nuke', minutes: 10 },
      { map: 'cs_office', minutes: 15 }
    ],
    amxx: { enabled: true, plugins: ['ultimate_sounds', 'war3ft'], options: {} }
  }
  const settings = cs16(newSettings(base, { name: 'Copy', mode: 'zombie', port: 27017, slots: 10 }))
  assert.equal(settings.name, 'Copy')
  assert.equal(settings.port, 27017)
  assert.equal(settings.rules.friendlyFire, true)
  assert.deepEqual(settings.pool, base.pool)
  assert.ok(settings.amxx.plugins.includes('zombie_plague'))
  assert.ok(!settings.amxx.plugins.includes('war3ft'), 'one game mode at a time')
  // Made from the defaults, a Zombie server starts on Zombie Plague's maps; from another server, on what fits of its.
  const zombie = newSettings(defaults('zombie'), { name: 'Zombies', mode: 'zombie', port: 27017, slots: 10 })
  if (supported) assert.equal(zombie.map, 'zm_dust2')
  assert.throws(() => newSettings(defaults(), { name: '-bad', mode: 'classic', port: 27017, slots: 10 }), /name/)
  const edited = cs16(editedSettings(base, { name: 'Renamed', mode: 'classic', port: 27020, slots: 12 }))
  assert.deepEqual({ ...edited, name: base.name, port: base.port, slots: base.slots, amxx: base.amxx }, base)
  assert.deepEqual(edited.amxx.plugins, ['ultimate_sounds'])
})

test('a fresh volume has server 1 where a single server always was, and room for seven more', async () => {
  const { data, fleet: instance } = fleet()
  try {
    const view = instance.view()
    assert.deepEqual(
      view.servers.map(({ id, port, status }) => ({ id, port, status })),
      [{ id: 1, port: 27015, status: 'Offline' }]
    )
    assert.equal(view.max, MAX_SERVERS)
    assert.equal(view.nextPort, 27016)
    assert.equal(view.webPort, 8080)
    assert.equal(fs.existsSync(path.join(data, 'servers')), false, 'nothing moves')
  } finally {
    await instance.close()
  }
})

test('an added server gets its own folder and settings, and is on the list after a restart', async () => {
  const { data, fleet: instance } = fleet()
  const seeded: string[] = []
  await instance.close()
  const reopened = createFleet({
    data,
    folder: () => path.join(data, 'game'),
    webPort: 8080,
    host: { bundle: null, hasTray: false },
    seed: root => seeded.push(root)
  })
  try {
    const view = await add(reopened, draft)
    assert.deepEqual(
      view.servers.map(({ id, name, port, slots }) => ({ id, name, port, slots })),
      [
        { id: 1, name: defaults().name, port: 27015, slots: 22 },
        { id: 2, name: 'Nostalgia Zombie', port: 27016, slots: 24 }
      ]
    )
    assert.equal(view.nextPort, 27017)
    assert.deepEqual(seeded, [path.join(data, 'engine-v1'), path.join(data, 'servers/2/engine-v1')])
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data, LIST_FILE), 'utf8')), { servers: [1, 2], running: [] })
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'servers/2/server.json'), 'utf8')).name, 'Nostalgia Zombie')
  } finally {
    await reopened.close()
  }
  const again = createFleet({
    data,
    folder: () => path.join(data, 'game'),
    webPort: 8080,
    host: { bundle: null, hasTray: false }
  })
  try {
    assert.deepEqual(
      again.view().servers.map(server => server.name),
      [defaults().name, 'Nostalgia Zombie']
    )
  } finally {
    await again.close()
  }
})

test('the servers running when the container stops start again with it, and only those', async () => {
  const { data, game, fleet: instance } = fleet()
  const saved = () => JSON.parse(fs.readFileSync(path.join(data, LIST_FILE), 'utf8')).running
  await add(instance, draft)
  await add(instance, { ...draft, port: 27017 })
  const [first, second, third] = [1, 2, 3].map(id => instance.get(id)!.server)
  // Running in any form counts, and is saved as it changes, so a container killed without warning has it too.
  first!.update('Starting')
  assert.deepEqual(saved(), [1])
  first!.update('Online', { map: 'de_dust2' })
  second!.update('Starting')
  second!.update('Stopping')
  second!.update('Offline')
  third!.update('Starting')
  third!.fail('Server exited (SIGSEGV).')
  assert.deepEqual(saved(), [1])
  // Servers the container stops as it closes stay on the list to start again.
  const closed = instance.close()
  first!.update('Stopping')
  first!.update('Offline')
  await closed
  assert.deepEqual(saved(), [1])

  const reopened = createFleet({
    data,
    folder: () => game,
    webPort: 8080,
    host: { bundle: null, hasTray: false, fixed: { lan: true, listed: false }, install: 'docker' }
  })
  const states: ServerStatus[] = []
  reopened.get(1)!.server.on('state', ({ status }: { status: ServerStatus }) => states.push(status))
  try {
    await reopened.resume()
    // It starts again, and without game data here it fails, so the next start leaves it off.
    assert.deepEqual(states, ['Starting', 'Failed'])
    assert.match(
      reopened
        .get(1)!
        .server.logs.map(entry => entry.message)
        .join('\n'),
      /Starting again: it was running when Nostalgia Server stopped\.\n[^]*Missing valve\/gfx\.wad/
    )
    assert.equal(reopened.get(2)!.server.state.status, 'Offline')
    assert.equal(reopened.get(3)!.server.state.status, 'Offline')
    assert.deepEqual(saved(), [])
  } finally {
    await reopened.close()
  }
})

test("a server can't take a port another has, the page's port or one out of range, and nothing is left behind", async () => {
  const { data, fleet: instance } = fleet()
  try {
    await assert.rejects(add(instance, { ...draft, port: 27015 }), /My CS 1.6 Server uses 27015\./)
    await assert.rejects(add(instance, { ...draft, port: 8080 }), /this page's own port/)
    await assert.rejects(add(instance, { ...draft, port: 80 }), /1024 to 65535/)
    await assert.rejects(add(instance, { ...draft, name: ' -bad' }), /name/)
    assert.equal(fs.existsSync(path.join(data, 'servers')), false)
    assert.equal(instance.view().servers.length, 1)
  } finally {
    await instance.close()
  }
})

test("a game mode needs its plugin in the image's AMX Mod X", async () => {
  const { fleet: instance } = fleet()
  try {
    await assert.rejects(add(instance, { ...draft, mode: 'war3' }), /Warcraft 3 Frozen Throne is not in this build/)
  } finally {
    await instance.close()
  }
})

test("a new server can start from another server's rules, bots and maps", async () => {
  const data = temp('volume')
  const saved = { ...defaults(), rules: { ...defaults().rules, friendlyFire: true, startMoney: 4000 } }
  fs.writeFileSync(path.join(data, 'server.json'), JSON.stringify(saved))
  const instance = createFleet({
    data,
    folder: () => path.join(data, 'game'),
    webPort: 8080,
    host: { bundle: null, hasTray: false }
  })
  try {
    await add(instance, { ...draft, from: 1 })
    const copy = cs16(instance.get(2)!.settings())
    assert.equal(copy.rules.friendlyFire, true)
    assert.equal(copy.rules.startMoney, 4000)
    await assert.rejects(add(instance, { ...draft, port: 27017, from: 7 }), /gone/)
  } finally {
    await instance.close()
  }
})

test('one host runs eight servers at most', async () => {
  const { fleet: instance } = fleet()
  try {
    for (let port = 27016; port < 27016 + MAX_SERVERS - 1; port++)
      await add(instance, { ...draft, name: `Server ${port}`, port })
    assert.equal(instance.view().servers.length, MAX_SERVERS)
    assert.equal(instance.view().nextPort, 27024)
    await assert.rejects(add(instance, { ...draft, port: 27030 }), /8 servers at most/)
  } finally {
    await instance.close()
  }
})

test('a deleted server takes its folder with it, and the last one stays', async () => {
  const detached: number[] = []
  const { data, fleet: instance } = fleet({ detach: id => detached.push(id) })
  try {
    await assert.rejects(Promise.resolve(instance.handlers.removeServer(1)), /at least one server/)
    await add(instance, draft)
    const view = (await instance.handlers.removeServer(2)) as Fleet
    assert.deepEqual(
      view.servers.map(server => server.id),
      [1]
    )
    assert.deepEqual(detached, [2])
    assert.equal(fs.existsSync(path.join(data, 'servers/2')), false)
    assert.equal(instance.get(2), undefined)
    await assert.rejects(
      Promise.resolve().then(() => instance.handlers.startServer(2)),
      /gone/
    )
    await add(instance, draft)
    await instance.handlers.removeServer(1)
    assert.equal(fs.existsSync(path.join(data, 'server.json')), false, "server 1's files go from where they were")
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data, LIST_FILE), 'utf8')), { servers: [2], running: [] })
  } finally {
    await instance.close()
  }
})

test("a server's own Settings can't take another server's port", async () => {
  const { fleet: instance } = fleet()
  try {
    await add(instance, draft)
    const second = instance.get(2)!
    await assert.rejects(
      Promise.resolve().then(() => second.handlers.save({ ...second.settings(), port: 27015 })),
      /My CS 1.6 Server uses 27015\./
    )
    await assert.rejects(
      Promise.resolve(instance.handlers.editServer({ ...draft, id: 2, port: 8080 })),
      /this page's own port/
    )
  } finally {
    await instance.close()
  }
})

test("the list page hears when a server's state changes, and the whole list when one is added", async () => {
  const { fleet: instance } = fleet()
  const heard: { servers: FleetServer[][]; refresh: Fleet[] } = { servers: [], refresh: [] }
  instance.events.on('servers', (servers: FleetServer[]) => heard.servers.push(servers))
  instance.events.on('refresh', (view: Fleet) => heard.refresh.push(view))
  try {
    instance.get(1)!.server.update('Starting')
    assert.equal(heard.servers.at(-1)?.[0]?.status, 'Starting')
    await add(instance, draft)
    assert.equal(heard.refresh.at(-1)?.servers.length, 2)
  } finally {
    await instance.close()
  }
})

test('the game data downloads once for every server, and no server starts while it does', async () => {
  let runs = 0
  let finish = () => {}
  const download: typeof downloadGame = async (_steam, folder, log, _signal, progress) => {
    runs++
    log('Downloading Half-Life and Counter-Strike from Steam.')
    progress({ stage: 'downloading', done: 1, total: 2 })
    await new Promise<void>(resolve => (finish = resolve))
    gameFiles(folder)
    progress(null)
  }
  const { fleet: instance } = fleet({ steam: ['steamcmd'], download })
  try {
    await add(instance, draft)
    const seen: (Progress | null)[] = []
    const news: GameProgress[] = []
    instance.events.on('progress', (value: GameProgress) => news.push(value))
    instance.get(2)!.server.on('progress', (value: Progress | null) => seen.push(value))
    const fromList = Promise.resolve(instance.handlers.downloadGame({ game: 'cs16' }))
    const fromServer = Promise.resolve(instance.get(2)!.handlers.downloadGame(undefined))
    assert.equal(instance.view().gameData.cs16.downloading, true)
    assert.equal(instance.get(2)!.snapshot().gameData.downloading, true)
    await assert.rejects(
      Promise.resolve().then(() => instance.get(1)!.handlers.start(undefined)),
      /Wait/
    )
    finish()
    await Promise.all([fromList, fromServer])
    assert.equal(runs, 1)
    assert.deepEqual(seen, [{ stage: 'downloading', done: 1, total: 2 }, null])
    assert.deepEqual(
      news,
      seen.flatMap(progress => ['cs16', 'hldm'].map(game => ({ game, progress }))),
      'the container page hears which games it is for'
    )
    assert.equal(instance.view().gameData.cs16.found, true)
    assert.equal(instance.get(2)!.snapshot().gameData.found, true)
    assert.match(
      instance
        .get(1)!
        .server.logs.map(entry => entry.message)
        .join('\n'),
      /from Steam/
    )
  } finally {
    await instance.close()
  }
})

test("each game's files have their folder in the container, which a server's settings never change", async () => {
  const data = temp('volume')
  const folder = (game: string) => path.join(data, 'files', game)
  // A settings file from elsewhere, and a new server copied from it, both read the container's folder.
  fs.writeFileSync(path.join(data, 'server.json'), JSON.stringify({ ...defaults(), folder: '/somewhere/else' }))
  const instance = createFleet({ data, folder, webPort: 8080, host: { bundle: null, hasTray: false } })
  try {
    assert.equal(instance.get(1)!.settings().folder, folder('cs16'))
    await add(instance, { ...draft, from: 1 })
    assert.equal(instance.get(2)!.settings().folder, folder('cs16'))
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'servers/2/server.json'), 'utf8')).folder, folder('cs16'))
    assert.deepEqual(instance.view().gameData, {
      cs16: { found: false, steam: false, downloading: false, folder: folder('cs16') },
      quake3: {
        found: false,
        steam: true,
        downloading: false,
        folder: folder('quake3'),
        fullGame: { step: 'none', busy: false }
      },
      hldm: { found: false, steam: false, downloading: false, folder: folder('hldm') },
      dod: { found: false, steam: false, downloading: false, folder: folder('dod') },
      et: { found: false, steam: true, downloading: false, folder: folder('et') },
      openarena: { found: false, steam: true, downloading: false, folder: folder('openarena') }
    })
    gameFiles(folder('cs16'))
    assert.equal(instance.view().gameData.cs16.found, true)
    assert.equal(instance.get(2)!.snapshot().gameData.found, true)
  } finally {
    await instance.close()
  }
})

test("Half-Life's files come with Counter-Strike's: one download, which the servers and the page of both hear of", async () => {
  const data = temp('volume')
  const game = path.join(data, 'game')
  let downloads = 0
  const instance = createFleet({
    data,
    folder: id => volumeFolder(data, id),
    webPort: 8080,
    steam: ['steamcmd'],
    host: { bundle: null, hasTray: false },
    download: async (_steam, folder, _log, _signal, progress) => {
      downloads++
      progress({ stage: 'downloading', done: 1, total: 2 })
      await new Promise(resolve => setTimeout(resolve, 5))
      gameFiles(folder)
    }
  })
  try {
    const heard: string[] = []
    instance.events.on('progress', ({ game }: { game: string }) => heard.push(game))
    await add(instance, { ...draft, mode: 'hlffa' })
    assert.equal(instance.get(2)!.settings().folder, game)
    await Promise.all([
      instance.handlers.downloadGame({ game: 'hldm' }),
      instance.handlers.downloadGame({ game: 'cs16' })
    ])
    assert.equal(downloads, 1)
    assert.deepEqual(heard, ['cs16', 'hldm'])
    assert.ok(instance.view().gameData.hldm.found && instance.view().gameData.cs16.found)
  } finally {
    await instance.close()
  }
})

test('a download of game files names its game', async () => {
  const { fleet: instance } = fleet({ steam: ['steamcmd'], download: async () => {} })
  try {
    for (const game of [undefined, 'cs16', { game: 'quake' }, { game: 1 }]) {
      await assert.rejects(
        Promise.resolve().then(() => instance.handlers.downloadGame(game)),
        /Choose a game/
      )
    }
  } finally {
    await instance.close()
  }
})

test('only the servers of a game that run on its older files are restarted', async () => {
  const { fleet: instance } = fleet()
  const calls: string[] = []
  try {
    for (const port of [27960, 27961]) await add(instance, { ...draft, name: `Arena ${port}`, mode: 'q3ffa', port })
    for (const id of [1, 2, 3]) {
      const controller = instance.get(id)!
      Object.assign(controller, { stale: () => id !== 3 })
      controller.handlers.stop = async () => void calls.push(`stop ${id}`)
      controller.handlers.start = async () => void calls.push(`start ${id}`)
    }
    assert.deepEqual(
      instance.view().servers.map(server => server.stale),
      [true, true, undefined]
    )
    await instance.handlers.restartStale('quake3')
    assert.deepEqual(calls, ['stop 2', 'start 2'])
    await assert.rejects(async () => instance.handlers.restartStale('chess'), /Choose a game/)
  } finally {
    await instance.close()
  }
})

test('the full version of a game comes in from the host, for a game that has one', async () => {
  const { fleet: instance } = fleet()
  const part = { id: 'page-one', at: 0, size: 5, data: Buffer.from('wrong') }
  try {
    await assert.rejects(instance.upload('cs16', part), /Choose a game whose full version/)
    await assert.rejects(instance.upload('toString', part), /Choose a game whose full version/)
    await assert.rejects(instance.upload('quake3', part), /That isn’t the full game’s pak0\.pk3/)
    const patch = async (input: unknown) => instance.handlers.patchGame(input)
    await assert.rejects(patch({ game: 'cs16' }), /Choose a game whose full version/)
    await assert.rejects(patch({ game: 'quake3' }), /Accept the licence/)
    await assert.rejects(patch({ game: 'quake3', licence: 'id-limited-use' }), /Add pak0\.pk3 first/)
    const after = (await instance.handlers.cancelUpload({ game: 'quake3', id: 'page-one' })) as Fleet
    assert.deepEqual(after.gameData.quake3.fullGame, { step: 'none', busy: false })
    assert.equal(after.gameData.cs16.fullGame, undefined)
  } finally {
    await instance.close()
  }
})

/** Puts a stand-in for ioquake3 where NOSTALGIA_QUAKE3_ENGINE has servers install their engine from. */
function quake3Build(t: TestContext): void {
  const build = temp('build')
  const code = path.join(build, 'baseq3', 'vm')
  fs.mkdirSync(code, { recursive: true })
  fs.writeFileSync(path.join(code, SERVER_CODE), '')
  fs.writeFileSync(path.join(build, SERVER), '')
  const before = process.env[ENGINE_ENV]
  process.env[ENGINE_ENV] = build
  t.after(() => {
    if (before === undefined) delete process.env[ENGINE_ENV]
    else process.env[ENGINE_ENV] = before
  })
}

test('on the desktop each new server brings its engine, and one call installs those that are missing', async t => {
  quake3Build(t)
  const { data, fleet: instance } = fleet({ webPort: 0, downloadsEngines: true, folder: () => '' })
  try {
    assert.deepEqual(instance.view().engines?.quake3, { missing: 0, outdated: 0, waiting: 0, installing: false })
    await add(instance, { ...draft, name: 'Arena', mode: 'q3ffa', port: 27960 })
    while (instance.get(2)!.installing()) await new Promise(resolve => setTimeout(resolve, 5))
    assert.equal(instance.view().engines?.quake3.missing, 0)
    // One that lost its engine gets it again.
    fs.rmSync(path.join(data, 'servers', '2', 'engine-v1'), { recursive: true })
    assert.equal(instance.view().engines?.quake3.missing, 1)
    const again = (await instance.handlers.installEngines('quake3')) as Fleet
    assert.equal(again.engines?.quake3.missing, 0)
    await assert.rejects(Promise.resolve(instance.handlers.installEngines('doom')), /Choose a game/)
  } finally {
    await instance.close()
  }
})

test("the desktop's host chooses a game's folder for all its servers, while they stand still", async () => {
  const chosen = temp('steam')
  const empty = temp('empty')
  let folder = ''
  const answers: (string | undefined)[] = [undefined, empty, chosen]
  const { data, fleet: instance } = fleet({
    webPort: 0,
    folder: () => folder,
    choose: {
      games: ['cs16'],
      ask: async () => answers.shift(),
      keep: (_game, next) => {
        folder = next
      }
    }
  })
  gameFiles(chosen)
  const choose = (game: string) => Promise.resolve(instance.handlers.chooseFolder(game)) as Promise<Fleet>
  try {
    await add(instance, draft)
    assert.equal(instance.view().gameData.cs16.chosen, true)
    assert.equal(instance.view().gameData.quake3.chosen, undefined)
    assert.equal((await choose('cs16')).gameData.cs16.found, false, 'the host thought better of it')
    await assert.rejects(choose('cs16'), /That folder has no Counter-Strike 1\.6/)
    assert.equal(folder, '')
    await assert.rejects(choose('quake3'), /keeps that game’s files itself/)
    const list = await choose('cs16')
    assert.equal(list.gameData.cs16.found, true)
    for (const id of [1, 2]) assert.equal(instance.get(id)!.settings().folder, chosen)
    const saved = JSON.parse(fs.readFileSync(path.join(data, 'servers', '2', 'server.json'), 'utf8')) as {
      folder: string
    }
    assert.equal(saved.folder, chosen)
    // A server that runs reads the folder it has now.
    instance.get(2)!.server.run = {} as never
    await assert.rejects(choose('cs16'), /Stop Nostalgia Zombie first/)
    instance.get(2)!.server.run = undefined as never
  } finally {
    await instance.close()
  }
})

test("the shared game data can't download without SteamCMD, and stops its download on close", async () => {
  const folder = temp('game')
  const driver = driverOf('cs16')
  const none = createGameData({ driver, folder: () => folder, progress: () => {}, changed: () => {} })
  await assert.rejects(
    none.download(() => {}),
    /cannot download game data/
  )
  let aborted = false
  const running = createGameData({
    driver,
    folder: () => folder,
    steam: ['steamcmd'],
    progress: () => {},
    changed: () => {},
    run: (_steam, _folder, _log, signal) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => {
          aborted = true
          reject(Error('Stopped.'))
        })
      )
  })
  const download = running.download(() => {})
  await running.close()
  await assert.rejects(download, /Stopped/)
  assert.equal(aborted, true)
  await assert.rejects(
    running.download(() => {}),
    /stopping/
  )
})

test("the shared game data asks its game's driver whether the files are there and how they download", async () => {
  const folder = temp('game')
  let has = false
  let runs = 0
  const driver = {
    hasData: () => has,
    canDownload: (steam?: readonly string[]) => !steam,
    noDownload: 'This game downloads without Steam only.',
    download: async () => {
      runs++
    }
  }
  const data = createGameData({ driver, folder: () => folder, progress: () => {}, changed: () => {} })
  assert.equal(data.steam, true, 'this game needs no SteamCMD')
  await data.download(() => {})
  assert.equal(runs, 1)
  has = true
  await data.download(() => {})
  assert.equal(runs, 1, 'files that are there are not downloaded again')
  const withSteam = createGameData({
    driver,
    folder: () => folder,
    steam: ['steamcmd'],
    progress: () => {},
    changed: () => {}
  })
  await assert.rejects(
    withSteam.download(() => {}),
    /without Steam only/
  )
})

test('a container runs servers of two games, each on its own files and its own engine', async () => {
  const data = temp('volume')
  const folder = (game: string) => path.join(data, 'files', game)
  const seeded: string[] = []
  const options: FleetOptions = {
    data,
    folder,
    webPort: 8080,
    host: { bundle: null, hasTray: false, fixed: { lan: true, listed: false }, install: 'docker' },
    seed: (root, game) => seeded.push(`${path.relative(data, root)} ${game}`)
  }
  const instance = createFleet(options)
  try {
    const arena = { name: 'Nostalgia Arena', mode: 'q3ffa', port: 27960, slots: 8, from: null }
    const list = await add(instance, arena)
    assert.deepEqual(
      list.servers.map(server => [server.id, server.game, server.mode, server.map]),
      [
        [1, 'cs16', 'classic', 'de_dust2'],
        [2, 'quake3', 'q3ffa', 'q3dm17']
      ]
    )
    const settings = instance.get(2)!.settings()
    assert.equal(settings.folder, folder('quake3'))
    assert.equal(instance.get(1)!.settings().folder, folder('cs16'))
    assert.deepEqual(seeded, ['engine-v1 cs16', path.join('servers', '2', 'engine-v1') + ' quake3'])

    // A server keeps its game: it is neither copied into another game's server nor moved to one.
    await assert.rejects(add(instance, { ...arena, name: 'Copy', port: 27961, from: 1 }), /Counter-Strike 1\.6's modes/)
    await assert.rejects(
      Promise.resolve(instance.handlers.editServer({ ...arena, id: 2, mode: 'zombie' })),
      /Quake III Arena's modes/
    )
    const copy = await add(instance, { ...arena, name: 'Duel', mode: 'q3duel', port: 27961, from: 2 })
    assert.deepEqual(
      copy.servers.map(server => server.mode),
      ['classic', 'q3ffa', 'q3duel']
    )

    // The demo's files have no Capture the Flag map, so a server of it is not made on them.
    fs.mkdirSync(path.join(folder('quake3'), 'demoq3'), { recursive: true })
    fs.writeFileSync(path.join(folder('quake3'), 'demoq3', 'pak0.pk3'), '')
    assert.equal(instance.view().gameData.quake3.found, true)
    assert.equal(instance.view().gameData.cs16.found, false, "another game's files are not this one's")
    await assert.rejects(
      add(instance, { ...arena, name: 'Flags', mode: 'q3ctf', port: 27962 }),
      /Capture the Flag needs the full game/
    )
    await assert.rejects(
      Promise.resolve(instance.handlers.downloadGame({ game: 'quake3' })),
      /Accept the licence of the files first/
    )
  } finally {
    await instance.close()
  }

  // The container starts again: each server's engine folder is seeded for the game its settings name.
  seeded.length = 0
  const again = createFleet(options)
  try {
    assert.deepEqual(seeded, [
      'engine-v1 cs16',
      path.join('servers', '2', 'engine-v1') + ' quake3',
      path.join('servers', '3', 'engine-v1') + ' quake3'
    ])
  } finally {
    await again.close()
  }
})

test('a page can sign in to Steam only where the container has the tool, and for a game with a full version', async () => {
  const without = fleet()
  const tool = fleet({ steamTool: [process.execPath, '-e', 'setInterval(() => {}, 1000)'] })
  const start = async (instance: typeof tool.fleet, game: unknown) => instance.handlers.steamQr(game) as Promise<Fleet>
  const steamOf = (view: Fleet) => view.gameData.quake3.fullGame?.steam
  try {
    assert.equal(steamOf(without.fleet.view()), undefined)
    await assert.rejects(start(without.fleet, 'quake3'), /can’t download from Steam/)
    assert.deepEqual(steamOf(tool.fleet.view()), { step: 'idle' })
    for (const game of ['cs16', 'another', undefined]) await assert.rejects(start(tool.fleet, game), /full version/)
    // Answered at once, with the sign-in going on.
    assert.deepEqual(steamOf(await start(tool.fleet, 'quake3')), { step: 'starting' })
    await assert.rejects(async () => tool.fleet.handlers.steamCode({ game: 'quake3', code: 'AB12C' }), /isn’t asking/)
    const stopped = (await tool.fleet.handlers.steamStop('quake3')) as Fleet
    assert.deepEqual(steamOf(stopped), { step: 'idle' })
    await assert.rejects(
      async () => tool.fleet.handlers.steamPassword({ game: 'quake3', name: 'me', password: '' }),
      /^Error: Enter your Steam password\.$/
    )
  } finally {
    await Promise.all([without.fleet.close(), tool.fleet.close()])
  }
})
