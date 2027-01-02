// Runs the Docker image the way a host would and checks it end to end. It exposes the game ports on UDP and shared
// services on UDP and TCP, and SteamCMD runs. With no game data, the list and the first server's page offer the
// download and the server would be listed. With game data in the volume (and unlisted, for a check), a second server
// can be added beside the first on a port of its own, and none on a port taken; a Half-Life one starts with the image's
// own library and its play page lists its map's files; a Day of Defeat one starts on files of its own; an Enemy
// Territory one has its engine and its play page, and isn't started, as its files aren't here; the first, started from
// its page's API, answers queries with AMX Mod X loaded, its play page lists the map's files, serves the map pictures and
// WebTransport reaches the server, the server stops cleanly, and the container stops on SIGTERM. CI runs it on the image
// it built.
//   node tests/docker-smoke.ts <image> <folder holding valve, cstrike and dod, with de_dust2, crossfire and dod_anzio>
import assert from 'node:assert/strict'
import { execFile as execFileCallback } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { type Mod, parseInfo, query } from '../src/games/goldsrc/query.ts'
import { PUBLISHED_PORTS } from '../src/shared/ports.ts'
import type { Fleet, Snapshot, SnapshotOf } from '../src/shared/types.ts'

const execFile = promisify(execFileCallback)
const [image, game] = process.argv.slice(2)
if (!image || !game) throw Error('Usage: node tests/docker-smoke.ts <image> <game data folder>')
const WEB = 18080
const PORT = 27015

const docker = async (...args: string[]) =>
  (await execFile('docker', args, { maxBuffer: 64 * 1024 * 1024 })).stdout.trim()

/** Waits until `check` returns something, polling each second, or fails saying what it waited for. */
async function until<T>(what: string, seconds: number, check: () => Promise<T | false | undefined>): Promise<T> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await delay(1000)) {
    const value = await check().catch(() => undefined)
    if (value !== undefined && value !== false) return value
  }
  throw Error(`Timed out after ${seconds} s waiting for ${what}.`)
}

/** Calls a page's API as a program would: no browser, so no cross-site headers. The first server's, unless `base`
 * says the list's (`/`) or another server's. */
async function call<T>(name: string, arg?: unknown, base = '/servers/1/'): Promise<T> {
  const response = await fetch(`http://127.0.0.1:${WEB}${base}api/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ arg })
  })
  const { result, error } = (await response.json()) as { result?: T; error?: string }
  if (error) throw Error(`${name}: ${error}`)
  return result as T
}

// Exercise the actual browser transport, including the page's referrer policy and the published UDP port.
async function queryThroughWebTransport(play: string, mod: Mod) {
  const { outputFiles } = await build({
    absWorkingDir: path.resolve(import.meta.dirname, '..'),
    entryPoints: ['../web/lib/game/transport/open.ts'],
    alias: { '@nostalgia/protocol': '../../packages/protocol/src/webPlay.ts' },
    nodePaths: [path.resolve(import.meta.dirname, '../node_modules')],
    bundle: true,
    write: false,
    globalName: 'probe',
    platform: 'browser'
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    const sockets: string[] = []
    page.on('websocket', socket => sockets.push(socket.url()))
    await page.goto(play)
    await page.addScriptTag({ content: outputFiles[0]!.text })
    const bytes = await page.evaluate(
      async request => {
        type Link = import('../../web/lib/game/transport/types.ts').Transport
        const { probe } = window as Window &
          typeof globalThis & { probe: { openTransport(target: { kind: 'host'; url: string }): Link } }
        const link = probe.openTransport({ kind: 'host', url: new URL('connect', location.href).href })
        try {
          await link.ready
          return await new Promise<number[]>((resolve, reject) => {
            const send = () => link.send(Uint8Array.from(request))
            const retry = setInterval(send, 500)
            const deadline = setTimeout(() => {
              clearInterval(retry)
              reject(Error('No WebTransport query response'))
            }, 10000)
            link.onDatagram(data => {
              clearInterval(retry)
              clearTimeout(deadline)
              resolve(Array.from(new Uint8Array(data)))
            })
            send()
          })
        } finally {
          link.close()
        }
      },
      Array.from(Buffer.from('\xff\xff\xff\xffTSource Engine Query\0', 'latin1'))
    )
    assert.deepEqual(sockets, [])
    return parseInfo(Buffer.from(bytes), mod)
  } finally {
    await browser.close()
  }
}

/** A server's play page, its content for the map being played, and its connection to the server. */
async function checkPlay(
  map: string,
  { id, port, mod }: { id: number; port: number; mod: Mod } = { id: 1, port: PORT, mod: 'cstrike' }
): Promise<void> {
  const play = `http://127.0.0.1:${WEB}/servers/${id}/play/`
  assert.match(await (await fetch(play)).text(), /play\.js/, 'the play page is in the image')
  const script = await fetch(play + 'play.js')
  assert.equal(script.headers.get('content-encoding'), 'gzip', "the page's script comes compressed")
  const again = await fetch(play + 'play.js', { headers: { 'If-None-Match': script.headers.get('etag')! } })
  assert.equal(again.status, 304, 'and only once')
  // The page names the map the server's state has, which its next status check (every 2 s) brings up to date after a
  // map change: a query can answer with the new map first.
  await until(`the play page to name ${map}`, 10, async () => {
    const server = (await (await fetch(play + 'server.json')).json()) as { map: string }
    return server.map === map
  })
  const manifest = (await (await fetch(`${play}content/manifest.json?map=${map}`)).json()) as {
    engine: Record<string, { size: number }>
    files: { path: string }[]
  }
  assert.ok(
    manifest.files.some(file => file.path === `${mod}/maps/${map}.bsp`),
    'the manifest lists the map'
  )
  const direct = await fetch(`http://127.0.0.1:27023/servers/${port}/nostalgia/status?nonce=abcdefghijklmnop`)
  assert.equal(((await direct.json()) as { map: string }).map, map)
  const picture = await fetch(play + 'maps/de_dust2.backdrop.jpg')
  assert.equal(picture.headers.get('content-type'), 'image/jpeg', 'the map pictures are in the image')
  assert.ok((await picture.arrayBuffer()).byteLength > 0)
  const engine = await fetch(play + 'content/engine/xash.wasm')
  assert.equal((await engine.arrayBuffer()).byteLength, manifest.engine.xash?.size, 'the engine downloads')
  const info = await queryThroughWebTransport(play, mod)
  assert.ok(info)
  assert.equal(info.map, map)
  console.log(`The play page lists ${manifest.files.length} files for ${map}, and WebTransport reaches the server.`)
}

/** A Half-Life server beside the first: the image's own library runs it, and people can play it in a browser. */
async function checkHalfLife(): Promise<void> {
  const port = PORT + 1
  const { servers } = await call<Fleet>(
    'addServer',
    { name: 'Black Mesa', mode: 'hltdm', port, slots: 8, from: null },
    '/'
  )
  const id = servers.at(-1)!.id
  const page = `/servers/${id}/`
  const status = async () => (await call<Snapshot>('snapshot', undefined, page)).state.status
  await call('start', undefined, page)
  await until('the Half-Life server to come online', 90, async () => (await status()) === 'Online')
  await checkPlay('crossfire', { id, port, mod: 'valve' })
  await call('stop', undefined, page)
  await until('the Half-Life server to stop', 20, async () => (await status()) === 'Offline')
  await call('removeServer', id, '/')
  console.log('A Half-Life server runs, and its play page reaches it.')
}

/** A Day of Defeat server beside the first: the image's own library runs it, on the files in its own folder. */
async function checkDayOfDefeat(): Promise<void> {
  const port = PORT + 1
  const { servers } = await call<Fleet>('addServer', { name: 'Anzio', mode: 'dodobj', port, slots: 8, from: null }, '/')
  const id = servers.at(-1)!.id
  const page = `/servers/${id}/`
  const snapshot = () => call<Snapshot>('snapshot', undefined, page)
  assert.equal((await snapshot()).gameData.found, true, 'its files are in /data/dod')
  await call('start', undefined, page)
  await until('the Day of Defeat server to come online', 90, async () => (await snapshot()).state.status === 'Online')
  await call('changeMap', 'dod_glider', page)
  await until('the Day of Defeat server on dod_glider', 60, async () => (await snapshot()).state.map === 'dod_glider')
  await call('stop', undefined, page)
  await until('the Day of Defeat server to stop', 20, async () => (await snapshot()).state.status === 'Offline')
  await call('removeServer', id, '/')
  console.log('A Day of Defeat server runs and changes its map.')
}

/** Enemy Territory's engine, where the image keeps it: the server's program, its library and its pack. */
const ET_ENGINE = '/opt/nostalgia-game-server/et-engine-v1'
const ET_FILES = ['etlded', 'home/legacy/qagame.mp.x86_64.so', 'home/legacy/legacy_nostalgia.pk3']

/** An Enemy Territory server's play page: all its files are in the image, and its script runs in a browser. */
async function checkEtPage(play: string): Promise<void> {
  const html = await (await fetch(play)).text()
  for (const file of ['play.js', 'play.css']) {
    assert.ok(html.includes(file), `the page asks for ${file}`)
    assert.equal((await fetch(play + file)).status, 200, `the image has ${file}`)
  }
  for (const [file, type] of [
    ['etjs.js', 'text/javascript; charset=utf-8'],
    ['etjs.wasm', 'application/wasm'],
    ['etjs.LICENSE.txt', 'text/plain; charset=utf-8'],
    ['art/etobj.webp', 'image/webp']
  ] as const)
    assert.equal((await fetch(play + file, { method: 'HEAD' })).headers.get('content-type'), type, file)
  assert.equal((await fetch(play + 'server.json')).status, 503, 'nobody can join a stopped server')
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    await page.goto(play)
    // What it says depends on the machine: one without a mouse is told so first.
    await page.getByRole('heading', { name: /^(Nothing to join|Not on this device)$/ }).waitFor({ timeout: 10_000 })
  } finally {
    await browser.close()
  }
}

/**
 * An Enemy Territory server beside the first: the image has its engine, and the server a copy of it. Its files are not
 * in the volume, so it isn't started; the system does find every library its engine needs, and its play page opens.
 */
async function checkEnemyTerritory(name: string): Promise<void> {
  const [program, library, pack] = ET_FILES.map(file => `${ET_ENGINE}/${file}`)
  await docker('exec', name, 'test', '-s', pack!)
  const needs = await docker('exec', name, 'sh', '-c', `ldd ${program} ${library} 2>&1`)
  assert.doesNotMatch(needs, /not found/, "the image has what Enemy Territory's engine needs")
  const { servers } = await call<Fleet>(
    'addServer',
    { name: 'Siwa', mode: 'etobj', port: PORT + 1, slots: 16, from: null },
    '/'
  )
  const id = servers.at(-1)!.id
  const snapshot = await call<Snapshot>('snapshot', undefined, `/servers/${id}/`)
  assert.equal(snapshot.settings.game, 'et')
  assert.equal(snapshot.installed, true, "the image's engine was copied into the volume")
  assert.equal(snapshot.gameData.found, false, 'the page offers the download')
  await checkEtPage(`http://127.0.0.1:${WEB}/servers/${id}/play/`)
  await call('removeServer', id, '/')
  console.log('An Enemy Territory server has its engine, and its play page opens.')
}

/** A data volume the container's user (uid 1000) can write, with the game data in it or not. */
function volume(withGame: boolean): string {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-docker-'))
  // Day of Defeat's download from Steam is a folder of its own, with Half-Life's files in it.
  const parts = { game: ['valve', 'cstrike'], dod: ['valve', 'dod'] }
  for (const [folder, mods] of withGame ? Object.entries(parts) : [])
    for (const mod of mods) fs.cpSync(path.join(game!, mod), path.join(data, folder, mod), { recursive: true })
  fs.chmodSync(data, 0o777)
  return data
}

/** Starts a container on `data`, runs `checks`, and always removes it, printing its log when something failed. */
async function container(name: string, data: string, env: string[], checks: () => Promise<void>): Promise<void> {
  await docker('rm', '-f', name).catch(() => {})
  await docker(
    'run',
    '-d',
    '--name',
    name,
    '-p',
    `127.0.0.1:${WEB}:8080`,
    '-p',
    `127.0.0.1:${PORT}:${PORT}/udp`,
    '-p',
    '127.0.0.1:27023:27023/tcp',
    '-p',
    '127.0.0.1:27023:27023/udp',
    '-v',
    `${data}:/data`,
    // A test container never goes on the site's list.
    ...['NOSTALGIA_REGISTRY=0', ...env].flatMap(value => ['-e', value]),
    image!
  )
  try {
    await until('the page', 60, async () => (await fetch(`http://127.0.0.1:${WEB}/`)).ok)
    await checks()
  } catch (error) {
    console.error(await docker('logs', name).catch(() => ''))
    throw error
  } finally {
    await docker('rm', '-f', name).catch(() => {})
  }
}

async function main(): Promise<void> {
  // Browser play and status share one port for the whole fleet.
  const exposed = JSON.parse(await docker('inspect', '-f', '{{json .Config.ExposedPorts}}', image!)) as object
  // One port for each server the container may run.
  for (let port = PUBLISHED_PORTS.first; port <= PUBLISHED_PORTS.last; port++) assert.ok(`${port}/udp` in exposed)
  for (const protocol of ['udp', 'tcp']) assert.ok(`27023/${protocol}` in exposed)
  await docker(
    'run',
    '--rm',
    '--entrypoint',
    'node',
    '-w',
    '/opt/nostalgia-game-server',
    image!,
    '-e',
    `import('@fails-components/webtransport-transport-http3-quiche')`
  )
  assert.ok('8080/tcp' in exposed, 'the image exposes the page')

  // Each copy into the image is a layer of its own, which brings the folders above it too: none may change whose they are.
  const owners = ['/opt', '/opt/steamcmd', '/opt/nostalgia-game-server', '/opt/nostalgia-game-server/map-pack', '/data']
  assert.deepEqual(
    (await docker('run', '--rm', '--entrypoint', 'stat', image!, '-c', '%n %U', ...owners)).split('\n'),
    [
      '/opt root',
      '/opt/steamcmd node',
      '/opt/nostalgia-game-server root',
      '/opt/nostalgia-game-server/map-pack root',
      '/data node'
    ]
  )

  // SteamCMD is a 32-bit program: it runs only if the image has its libraries. The image build already updated it, but
  // each run still asks Steam for updates, which sometimes fails on the first try.
  for (let attempt = 1; ; attempt++) {
    try {
      await docker('run', '--rm', '--entrypoint', '/opt/steamcmd/steamcmd.sh', image!, '+quit')
      break
    } catch (error) {
      if (attempt === 3) throw error
      console.log(`SteamCMD failed (attempt ${attempt} of 3), trying again.`)
      await delay(10_000)
    }
  }
  console.log('SteamCMD runs.')

  await container('nostalgia-game-server-smoke-empty', volume(false), [], async () => {
    assert.match(
      await (await fetch(`http://127.0.0.1:${WEB}/`)).text(),
      /docker\.js/,
      'the control page is the first page'
    )
    const fleet = await call<Fleet>('servers', undefined, '/')
    assert.deepEqual(
      fleet.servers.map(server => server.id),
      [1],
      'a new volume has one server'
    )
    assert.equal(fleet.servers[0]?.ready, false, 'it waits for the game data')
    const snapshot = await call<Snapshot>('snapshot')
    assert.deepEqual(snapshot.gameData, { found: false, steam: true, downloading: false })
    assert.deepEqual(
      fleet.gameData.quake3.fullGame?.steam,
      { step: 'idle' },
      'a host can sign in to Steam for Quake III Arena'
    )
    assert.equal(snapshot.installed, true, "the image's engine was copied into the volume")
    assert.equal(snapshot.settings.listed, true, 'a container lists its server by default')
    console.log('Without game data, the page offers the download.')
    const auth = (body: unknown) =>
      fetch(`http://127.0.0.1:${WEB}/admin-auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
    const code = await docker('exec', 'nostalgia-game-server-smoke-empty', 'cat', '/data/admin-setup-code')
    const enabled = await auth({ action: 'setup', code, next: 'container test password' })
    assert.equal(enabled.status, 200)
    assert.match(await (await fetch(`http://127.0.0.1:${WEB}/`)).text(), /login\.js/)
    await assert.rejects(call('snapshot'), /Sign in/)
    const challenge = await auth({ action: 'challenge' })
    assert.equal(challenge.status, 200)
    assert.match(await challenge.text(), /data:image\/png;base64,/, 'the image renders login symbols')
    console.log('The admin lock protects the control page and serves challenges.')
  })

  // A check run has no place on the public server lists.
  const data = volume(true)
  await container('nostalgia-game-server-smoke', data, ['NOSTALGIA_LISTED=0'], async () => {
    const snapshot = await call<SnapshotOf<'cs16'>>('snapshot')
    assert.equal(snapshot.settings.listed, false)
    assert.equal(snapshot.gameData.found, true)
    assert.equal(snapshot.amxxAvailable, true)
    await assert.rejects(
      call('addServer', { name: 'Clash', mode: 'zombie', port: PORT, slots: 20, from: null }, '/'),
      /uses 27015/
    )
    const added = await call<Fleet>(
      'addServer',
      { name: 'Zombies', mode: 'zombie', port: PORT + 1, slots: 20, from: null },
      '/'
    )
    assert.deepEqual(
      added.servers.map(({ id, mode, port, ready }) => ({ id, mode, port, ready })),
      [
        { id: 1, mode: 'classic', port: PORT, ready: true },
        { id: 2, mode: 'zombie', port: PORT + 1, ready: true }
      ],
      "the second server has the image's engine and the shared game data"
    )
    const zombies = await call<Snapshot>('snapshot', undefined, '/servers/2/')
    assert.equal(zombies.settings.name, 'Zombies')
    // The image's map pack: a new Zombie server starts on Zombie Plague's maps, which only a Zombie server offers.
    assert.equal(zombies.settings.map, 'zm_dust2')
    assert.ok(zombies.maps.includes('de_mirage'), "the image has Nostalgia's map pack")
    assert.ok(!snapshot.maps.some(map => map.startsWith('zm_')), 'a Classic server offers no Zombie Plague maps')
    await call('removeServer', 2, '/')
    console.log('A second server is added on a port of its own, and deleted.')
    await checkHalfLife()
    await checkDayOfDefeat()
    await checkEnemyTerritory('nostalgia-game-server-smoke')
    await call('start')
    await until(
      'the server to come online',
      90,
      async () => (await call<Snapshot>('snapshot')).state.status === 'Online'
    )
    const info = await until('an answer to a query', 30, () => query(PORT, 'cstrike'))
    assert.equal(info.name, snapshot.settings.name)
    const { logs } = await call<Snapshot>('snapshot')
    assert.ok(
      logs.some(entry => entry.message.includes('AMX Mod X core loaded')),
      'AMX Mod X loads'
    )
    console.log(`Online: ${info.name} on ${info.map}, AMX Mod X loaded.`)
    await checkPlay(info.map)
    // A map of the pack, which each launch puts in the server's own cstrike folder, and the play page sends with its files.
    await call('changeMap', 'de_mirage')
    await until('the server on de_mirage', 60, async () => (await query(PORT, 'cstrike'))?.map === 'de_mirage')
    await checkPlay('de_mirage')
    await call('stop')
    await until('the server to stop', 20, async () => (await call<Snapshot>('snapshot')).state.status === 'Offline')
    await call('start')
    await until(
      'the server to come online again',
      90,
      async () => (await call<Snapshot>('snapshot')).state.status === 'Online'
    )
    // Docker's stop sends SIGTERM: Nostalgia Server stops the server and exits well inside the 10 seconds before SIGKILL.
    const started = Date.now()
    await docker('stop', 'nostalgia-game-server-smoke')
    assert.equal(await docker('inspect', '-f', '{{.State.ExitCode}}', 'nostalgia-game-server-smoke'), '0')
    assert.ok(Date.now() - started < 9000, 'the container stopped before Docker had to kill it')
    console.log('The container stops cleanly on SIGTERM.')
  })
  // As after docker compose down and up: a new container on the same volume starts the server that was running.
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(data, 'servers.json'), 'utf8')).running, [1])
  await container('nostalgia-game-server-smoke-again', data, ['NOSTALGIA_LISTED=0'], async () => {
    await until(
      'the server to come online with the new container',
      90,
      async () => (await call<Snapshot>('snapshot')).state.status === 'Online'
    )
    await until('an answer to a query', 30, () => query(PORT, 'cstrike'))
    console.log('A new container starts the server that was running when the last one stopped.')
  })
  console.log('Docker image checks passed.')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
