import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import net, { type AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { defaults } from '../src/main/config.ts'
import { cs16 } from './cs16.ts'
import type { SiteState } from '../src/main/site-content.ts'
import { createController, type Host } from '../src/main/controller.ts'
import { ENGINE_PIN } from '../src/main/engine-pin.ts'
import { build, RELEASE_FILE } from '../src/main/runtime.ts'
import { createUpdates } from '../src/main/updates.ts'
import { GAMES } from '../src/shared/games.ts'
import { channels } from '../src/shared/types.ts'

function host(extra: Partial<Host> = {}): Host {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-controller-'))
  return {
    root: path.join(folder, 'engine'),
    file: path.join(folder, 'server.json'),
    bundle: null,
    hasTray: false,
    ...extra
  }
}

test('the controller hands the host the address and log lines as text to copy', () => {
  const controller = createController(host())
  assert.equal(controller.handlers.copy('address'), `127.0.0.1:${defaults().port}`)
  const text = String(controller.handlers.copy('logs'))
  assert.match(text, /Nostalgia Server initialized\./)
  assert.equal(text.split('\n').length, controller.server.logs.length)
})

// A container decides where the game data is and that the server listens on every interface; a saved settings file
// from elsewhere can't change either.
test("a host's fixed settings hold over the saved ones", () => {
  const settings = host()
  fs.writeFileSync(settings.file, JSON.stringify({ ...defaults(), lan: false, folder: '/somewhere/else' }))
  const controller = createController({ ...settings, fixed: { lan: true, folder: '/data/game' } })
  assert.equal(controller.settings().lan, true)
  assert.equal(controller.settings().folder, '/data/game')
  assert.equal(controller.snapshot().settings.folder, '/data/game')
})

test("a server's game folder is its host's to say: a save can't change it, and it follows the host's new one", () => {
  let folder = '/games/first'
  const own = host({ folder: () => folder })
  fs.writeFileSync(own.file, JSON.stringify({ ...defaults(), folder: '/somewhere/else' }))
  const controller = createController(own)
  assert.equal(controller.settings().folder, '/games/first')
  folder = '/games/second'
  assert.equal(controller.settings().folder, '/games/first', 'until it is told')
  controller.moved()
  assert.equal(controller.settings().folder, '/games/second')
  assert.equal((JSON.parse(fs.readFileSync(own.file, 'utf8')) as { folder: string }).folder, '/games/second')

  const elsewhere = host()
  fs.writeFileSync(elsewhere.file, JSON.stringify(defaults('q3ffa')))
  const alone = createController(elsewhere)
  assert.throws(() => alone.handlers.save({ ...alone.settings(), folder: '/other' }), /keeps its game files/)
})

// A container's server has its game folder from the start, and the host sets it up before downloading the game.
// The other games need AMX Mod X to save, which this host hasn't.
for (const id of ['quake3', 'et', 'openarena'] as const)
  test(`${GAMES[id].name}: a server saves its settings before the game's files are in its folder`, () => {
    const own = host()
    const mode = GAMES[id].modes[0].id
    const folder = path.join(path.dirname(own.file), 'game')
    fs.writeFileSync(own.file, JSON.stringify(defaults(mode)))
    const controller = createController({ ...own, folder: () => folder })
    controller.handlers.save({ ...controller.settings(), name: 'Set up first', rotate: true })
    assert.equal(controller.settings().name, 'Set up first')
    assert.equal(controller.settings().rotate, true)
  })

test('a closed controller starts nothing more', async () => {
  const controller = createController(host())
  assert.equal(controller.active(), false)
  await controller.close()
  assert.throws(() => controller.handlers.start(undefined), /Wait for the current operation to finish/)
})

// Several servers in one container share one version check: the container starts and stops it, not each server.
test('a shared version check is left to the host to start and stop', async () => {
  const settings = host()
  const calls: string[] = []
  const shared = createUpdates({
    file: path.join(path.dirname(settings.file), 'updates.json'),
    version: '1.0.0',
    install: 'docker',
    changed: () => {}
  })
  const controller = createController({
    ...settings,
    updates: { ...shared, start: () => calls.push('start'), stop: () => calls.push('stop') }
  })
  assert.equal(controller.snapshot().updates.running, '1.0.0')
  await controller.close()
  assert.deepEqual(calls, [])
})

test("another server's port is asked about only when the port changes", () => {
  const asked: number[] = []
  const controller = createController(
    host({
      portProblem: port => {
        asked.push(port)
        return `Zombies uses ${port}.`
      }
    })
  )
  // Saving the same port leaves the other servers out of it: whatever else a build without plugins refuses, it
  // is not a clash.
  try {
    controller.handlers.save(controller.settings())
  } catch (error) {
    assert.doesNotMatch(String(error), /Zombies/)
  }
  assert.deepEqual(asked, [])
  assert.throws(() => controller.handlers.save({ ...controller.settings(), port: 27016 }), /Zombies uses 27016\./)
  assert.deepEqual(asked, [27016])
})

/** A stand-in for SteamCMD, run by Node: it reports progress, then writes the files that make a game folder. */
function fakeSteam(): string[] {
  const script = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-steamcmd-')), 'steamcmd.cjs')
  fs.writeFileSync(
    script,
    `
const fs = require('node:fs'), path = require('node:path')
const args = process.argv.slice(2)
const dir = args[args.indexOf('+force_install_dir') + 1]
console.log(' Update state (0x61) downloading, progress: 50.00 (300 / 600)')
for (const file of ['valve/gfx.wad', 'cstrike/liblist.gam']) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
  fs.writeFileSync(path.join(dir, file), '')
}
`
  )
  return [process.execPath, script]
}

test('a host with SteamCMD downloads the missing game data into its folder, reporting progress', async () => {
  const settings = host()
  const folder = path.join(path.dirname(settings.file), 'game')
  const controller = createController({ ...settings, steam: fakeSteam(), fixed: { folder, lan: true } })
  assert.deepEqual(controller.snapshot().gameData, { found: false, steam: true, downloading: false })
  const progress: unknown[] = []
  controller.server.on('progress', value => progress.push(value))
  const snapshot = (await controller.handlers.downloadGame(undefined)) as ReturnType<typeof controller.snapshot>
  assert.deepEqual(snapshot.gameData, { found: true, steam: true, downloading: false })
  assert.deepEqual(progress, [{ stage: 'downloading', done: 300, total: 600 }, null])
  assert.ok(controller.server.logs.some(entry => entry.message === 'Counter-Strike 1.6 game files downloaded.'))
})

test('a host without SteamCMD says to bring the game data, and never runs it', async () => {
  const controller = createController(host())
  assert.equal(controller.snapshot().gameData.steam, false)
  await assert.rejects(
    Promise.resolve().then(() => controller.handlers.downloadGame(undefined)),
    /cannot download game data/
  )
})

/** A free TCP port on loopback. */
async function freePort(): Promise<number> {
  const server = net.createServer()
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  await new Promise(resolve => server.close(resolve))
  return port
}

/** A stand-in for the site's registry that lists every server and notes each request's method. */
async function fakeRegistry() {
  const methods: string[] = []
  const server = http.createServer((request, response) => {
    methods.push(request.method ?? '')
    request.resume()
    request.on('end', () => {
      if (request.method === 'DELETE') response.writeHead(204).end()
      else {
        response.writeHead(201, { 'Content-Type': 'application/json' })
        response.end(
          JSON.stringify({ id: 'k3x9k3x9k3', token: 'secret-token-0123456789', interval: 1800, address: '203.0.113.7' })
        )
      }
    })
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/servers`
  return { url, methods, close: () => new Promise(resolve => server.close(resolve)) }
}

async function until(condition: () => boolean): Promise<void> {
  for (let tries = 0; !condition(); tries++) {
    if (tries > 200) throw Error('timed out')
    await new Promise(resolve => setTimeout(resolve, 10))
  }
}

const online = { name: 'Nostalgia Classic', map: 'de_dust2', players: 0, bots: 0, slots: 16 }

test('only a server set to be listed goes on the site, while it is online', async () => {
  const registry = await fakeRegistry()
  const unlisted = host({ registry: registry.url })
  fs.writeFileSync(unlisted.file, JSON.stringify({ ...defaults(), lan: true, listed: false, port: await freePort() }))
  const listed = host({ registry: registry.url, version: '0.1.0' })
  fs.writeFileSync(listed.file, JSON.stringify({ ...defaults(), lan: true, listed: true, port: await freePort() }))
  const quiet = createController(unlisted)
  const controller = createController(listed)
  try {
    quiet.server.update('Online', online)
    await new Promise(resolve => setTimeout(resolve, 50))
    assert.deepEqual(registry.methods, [], 'an unlisted server never contacts the registry')
    assert.equal(quiet.snapshot().listing, undefined)

    const refreshed: unknown[] = []
    controller.server.on('refresh', (snapshot: { listing?: unknown }) => refreshed.push(snapshot.listing))
    controller.server.update('Starting')
    assert.deepEqual(registry.methods, [], 'a starting server is not listed yet')
    controller.server.update('Online', online)
    await until(() => controller.snapshot().listing?.status === 'listed')
    assert.deepEqual(registry.methods, ['POST'])
    assert.deepEqual(
      refreshed.at(-1),
      { status: 'listed', text: "On Nostalgia's server list" },
      'the window hears of it'
    )

    controller.server.update('Offline')
    await until(() => registry.methods.length === 2)
    assert.deepEqual(registry.methods, ['POST', 'DELETE'])
    assert.equal(controller.snapshot().listing, undefined)
  } finally {
    // Closing takes a server off the list and closes its status listener, so a failed check can't leave one open.
    await Promise.all([quiet.close(), controller.close()])
    await registry.close()
  }
})

test('a listed Day of Defeat server asks for a place on the site', async () => {
  const registry = await fakeRegistry()
  const front = host({ registry: registry.url })
  fs.writeFileSync(
    front.file,
    JSON.stringify({ ...defaults('dodobj'), lan: true, listed: true, port: await freePort() })
  )
  const controller = createController(front)
  try {
    assert.equal(controller.snapshot().settings.game, 'dod')
    controller.server.update('Online', { name: 'Anzio', map: 'dod_anzio', players: 0, bots: 0, slots: 16 })
    await until(() => controller.snapshot().listing?.status === 'listed')
    assert.deepEqual(registry.methods, ['POST'])
  } finally {
    await controller.close()
    await registry.close()
  }
})

/** The shared listener, as the controller calls it: it keeps what it was given. */
function sharedListener() {
  const attached: { status: () => unknown; play: (() => SiteState) | undefined }[] = []
  const services = {
    port: 27023,
    attach: (_port: number, _bind: string, routes: { status: () => unknown }, play: (() => SiteState) | undefined) => {
      attached.push({ status: routes.status, play })
      return Promise.resolve()
    },
    detach: () => Promise.resolve(),
    available: () => true,
    registration: () => ({ servicePort: 27023, fingerprints: undefined }),
    localPlay: () => undefined,
    finished: () => Promise.resolve()
  } as unknown as Host['services']
  return { attached, services }
}

for (const { mode, game, map } of [
  { mode: 'etobj', game: 'et', map: 'oasis' },
  { mode: 'oactf', game: 'openarena', map: 'oa_ctf2' }
] as const) {
  test(`a server of ${game} set to be listed goes on the site and plays there, though its engine has no public list`, async () => {
    const registry = await fakeRegistry()
    const { attached, services } = sharedListener()
    const field = host({ registry: registry.url, services, directDir: os.tmpdir() })
    fs.writeFileSync(field.file, JSON.stringify({ ...defaults(mode), lan: true, listed: true, port: await freePort() }))
    const controller = createController(field)
    try {
      assert.equal(controller.snapshot().settings.game, game)
      controller.server.update('Online', { name: 'Siwa', map, players: 0, bots: 0, slots: 16 })
      await until(() => controller.snapshot().listing?.status === 'listed')
      assert.deepEqual(registry.methods, ['POST'])
      assert.ok(!controller.server.logs.some(({ level }) => level === 'error'))
      // Without its own answers for the site's page, the list has the server but nobody can play on it there.
      const site = attached[0]?.play?.()
      assert.equal(site?.game, game)
      assert.equal(site?.server?.map, map)
    } finally {
      await controller.close()
      await registry.close()
    }
  })
}

test('a Quake III Arena server is listed with its game, but offers the site no play page of its own', async () => {
  const registry = await fakeRegistry()
  const { attached, services } = sharedListener()
  const arena = host({ registry: registry.url, version: '0.1.0', services, directDir: os.tmpdir() })
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-quake3-'))
  fs.mkdirSync(path.join(folder, 'demoq3'))
  fs.writeFileSync(path.join(folder, 'demoq3', 'pak0.pk3'), '')
  fs.writeFileSync(
    arena.file,
    JSON.stringify({ ...defaults('q3ffa'), lan: true, listed: true, port: await freePort(), folder })
  )
  const controller = createController(arena)
  try {
    const snapshot = controller.snapshot()
    assert.equal(snapshot.game, 'quake3')
    assert.equal(snapshot.settings.game, 'quake3')
    assert.deepEqual(snapshot.maps, ['q3dm1', 'q3dm7', 'q3dm17', 'q3tourney2'], 'the maps the demo has')
    assert.deepEqual([snapshot.gameData.found, snapshot.gameData.steam, snapshot.installed], [true, true, false])
    if (snapshot.game === 'quake3') assert.equal(snapshot.edition, 'demo')
    assert.ok(
      controller.server.logs.some(entry => entry.message === 'Install the ioquake3 engine under Game files.'),
      "the log names the game's own engine"
    )

    controller.server.update('Online', { name: 'Arena', map: 'q3dm17', players: 0, bots: 0, slots: 8 })
    await until(() => controller.snapshot().listing?.status === 'listed')
    assert.deepEqual(registry.methods, ['POST'])
    assert.equal(attached.length, 1)
    assert.deepEqual(attached[0]?.status(), {
      name: 'Arena',
      map: 'q3dm17',
      players: 0,
      bots: 0,
      slots: 8,
      game: 'quake3',
      mode: 'q3ffa',
      edition: 'demo',
      version: '0.1.0',
      servicePort: 27023,
      fingerprints: undefined
    })
    // What the site's play page gets: the game's own answers, not Counter-Strike's folders.
    const { play } = attached[0] as { play: () => SiteState }
    const site = play()
    assert.equal(site.game, 'quake3')
    assert.equal(site.server?.map, 'q3dm17')
    assert.deepEqual(site.game === 'quake3' && [site.where.folder, site.where.edition], [folder, 'demo'])

    assert.deepEqual(controller.handlers.admins(undefined), { admins: [], invites: [], bans: [] })
    // Counter-Strike's own calls are refused, and so is a save that would make it another game's server.
    assert.throws(() => controller.handlers.localAdmin(true), /Quake III Arena servers have no localAdmin/)
    assert.throws(() => controller.handlers.save(defaults('classic')), /A server keeps its game/)
    await assert.rejects(
      Promise.resolve().then(() => controller.handlers.downloadGame(undefined)),
      /Accept the licence of the files first/
    )
  } finally {
    await controller.close()
    await registry.close()
  }
})

test('browsers stay connected to a server that stops until the game has ended', async () => {
  const calls: string[] = []
  const services = {
    port: 27023,
    attach: () => Promise.resolve(void calls.push('attach')),
    detach: () => Promise.resolve(void calls.push('detach')),
    available: () => true,
    registration: () => ({ servicePort: 27023, fingerprints: undefined }),
    localPlay: () => undefined,
    finished: () => Promise.resolve()
  } as unknown as Parameters<typeof createController>[0]['services']
  const controller = createController(host({ services, install: 'docker' }))
  try {
    controller.server.update('Online', { name: 'Beach', map: 'de_dust2', players: 1, bots: 0, slots: 8 })
    controller.server.update('Stopping')
    assert.deepEqual(calls, ['attach'], 'its game says goodbye to them')
    controller.server.update('Offline')
    assert.deepEqual(calls, ['attach', 'detach'])
  } finally {
    await controller.close()
  }
})

/** A listed server's controller on a free port, with a map pack, a console that notes what it's sent, and the registry. */
async function listedServer() {
  const registry = await fakeRegistry()
  const setup = host({ registry: registry.url, version: '0.1.0' })
  const pack = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-pack-'))
  fs.mkdirSync(path.join(pack, 'cstrike', 'maps'), { recursive: true })
  fs.writeFileSync(path.join(pack, 'cstrike', 'maps', 'csgo_mirage.bsp'), 'mirage')
  const port = await freePort()
  fs.writeFileSync(setup.file, JSON.stringify({ ...defaults(), lan: true, listed: true, port }))
  const controller = createController({ ...setup, pack })
  const sent: string[] = []
  controller.server.run = {
    settings: controller.settings(),
    link: { send: (line: string) => sent.push(line), close: () => {} }
  } as never
  return {
    controller,
    registry,
    port,
    sent,
    close: async () => {
      await controller.close()
      await registry.close()
      fs.rmSync(pack, { recursive: true, force: true })
    }
  }
}

test("an online server gives players' games its maps' files on its game port, at the address it's listed at", async () => {
  const { controller, registry, port, sent, close } = await listedServer()
  try {
    controller.server.update('Online', online)
    await until(() => sent.length > 0)
    assert.deepEqual(sent, [`sv_downloadurl "http://203.0.113.7:${port}/"`], 'once the site says the address')
    assert.deepEqual(registry.methods, ['POST'])
    assert.equal(await (await fetch(`http://127.0.0.1:${port}/maps/csgo_mirage.bsp`)).text(), 'mirage')
    assert.equal((await fetch(`http://127.0.0.1:${port}/server.cfg`)).status, 404)

    controller.server.update('Offline')
    await until(() => registry.methods.length === 2)
    await assert.rejects(fetch(`http://127.0.0.1:${port}/maps/csgo_mirage.bsp`), 'the game port closed with the server')
  } finally {
    await close()
  }
})

test("a game port another program holds is reported, and the server isn't listed", async () => {
  const { controller, registry, port, sent, close } = await listedServer()
  const blocker = net.createServer()
  await new Promise<void>(resolve => blocker.listen(port, '0.0.0.0', resolve))
  try {
    controller.server.update('Online', online)
    await until(() => controller.snapshot().listing?.status === 'problem')
    const messages = controller.server.logs.map(entry => entry.message)
    assert.ok(messages.includes(`TCP port ${port} is in use, so players' games download maps from the server slowly.`))
    assert.ok(messages.includes(`TCP port ${port} is in use, so Nostalgia's server list can't check this server.`))
    assert.deepEqual(registry.methods, [])
    assert.deepEqual(sent, [], 'the engine sends the files itself')
  } finally {
    blocker.close()
    await close()
  }
})

test('the game port opens on the port the engine runs on, not one saved since', async () => {
  const { controller, port: saved, sent, close } = await listedServer()
  const port = await freePort()
  const run = controller.server.run
  assert.ok(run)
  run.settings = { ...run.settings, port }
  try {
    controller.server.update('Online', online)
    await until(() => sent.length > 0)
    assert.deepEqual(sent, [`sv_downloadurl "http://203.0.113.7:${port}/"`])
    assert.equal(await (await fetch(`http://127.0.0.1:${port}/maps/csgo_mirage.bsp`)).text(), 'mirage')
    await assert.rejects(fetch(`http://127.0.0.1:${saved}/maps/csgo_mirage.bsp`))
  } finally {
    await close()
  }
})

test('a host hears of an outdated engine, and an up-to-date one is not downloaded again', { skip: !build }, async t => {
  assert.ok(build)
  const settings = host()
  for (const file of [build[2], 'cstrike/dlls/' + build[3]]) {
    fs.mkdirSync(path.join(settings.root, path.dirname(file)), { recursive: true })
    fs.writeFileSync(path.join(settings.root, file), 'old')
  }
  const fetched = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }))
  const controller = createController(settings)
  assert.equal(controller.snapshot().engineOutdated, true)
  assert.match(String(controller.handlers.copy('logs')), /An engine update is ready/)
  await assert.rejects(Promise.resolve(controller.handlers.updateEngine(undefined)), /HTTP 503/)
  assert.equal(controller.snapshot().installed, true)
  assert.equal(controller.snapshot().engineOutdated, true)

  fs.writeFileSync(path.join(settings.root, RELEASE_FILE), ENGINE_PIN.release)
  fetched.mock.resetCalls()
  await controller.handlers.updateEngine(undefined)
  assert.equal(controller.snapshot().engineOutdated, false)
  assert.equal(fetched.mock.callCount(), 0)
})

test("every call a page makes has a handler: the controller's own or its game's", async () => {
  const controller = createController(host())
  for (const name of channels) assert.equal(typeof controller.handlers[name], 'function', name)
  // Counter-Strike's own: the admin plugin's list, and what its pages get beyond the common snapshot.
  assert.deepEqual(await controller.handlers.admins(undefined), { admins: [], invites: [], bans: [] })
  const snapshot = cs16(controller.snapshot())
  assert.ok(Array.isArray(snapshot.catalog) && snapshot.catalog.length > 0)
  assert.equal(snapshot.botsInstalled, false)
  assert.ok(snapshot.maps.includes(snapshot.settings.map))
  await controller.close()
})

test("the log names the server's engine and game as its driver does", async () => {
  const controller = createController(host())
  const lines = controller.server.logs.map(entry => entry.message)
  assert.ok(lines.includes('Install the Xash3D engine under Game files.'))
  assert.ok(lines.some(line => line.startsWith('Choose the folder with the game files first')))
  await controller.close()
})
