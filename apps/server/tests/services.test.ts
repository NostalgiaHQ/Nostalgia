import { appendFile, mkdtemp, rename, rm, truncate, writeFile } from 'node:fs/promises'
import { networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import dgram from 'node:dgram'
import net from 'node:net'
import { X509Certificate, createPrivateKey } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { certificates, rotationDue } from '../src/main/certificate.ts'
import { createServices, servicesPort } from '../src/main/services.ts'
import { contentOf, type SiteState } from '../src/main/site-content.ts'
import { localAccess } from '../src/main/local-play.ts'
import { type Game, pacer, playRoute, sendFile, transferQueue } from '../src/main/direct.ts'
import { downloadUrl } from '../src/main/downloads.ts'
test('a pinned certificate can rotate repeatedly, with an overlap for the server list', async () => {
  const day = 86400000
  let now = Date.now()
  let pair = await certificates(now)
  for (let i = 0; i < 4; i++) {
    const { current, next } = pair
    const x = new X509Certificate(current.cert)
    assert.ok(x.checkPrivateKey(createPrivateKey(current.privKey)))
    assert.equal(x.publicKey.asymmetricKeyDetails?.namedCurve, 'prime256v1')
    assert.equal(x.fingerprint256.replaceAll(':', '').toLowerCase(), pair.fingerprints[0])
    assert.ok(Date.parse(x.validTo) - Date.parse(x.validFrom) < 14 * day)
    assert.ok(!rotationDue(current, 0, now + 9 * day))
    assert.ok(rotationDue(current, 0, now + 10 * day))
    assert.ok(!rotationDue(current, 1, now + 10 * day))
    assert.ok(rotationDue(current, 1, now + 12 * day))
    now += 10 * day
    pair = await certificates(now, next)
    assert.equal(pair.current.fingerprint, next.fingerprint)
  }
})
test('the host can set a shared port and FastDL selects its own game', () => {
  assert.equal(servicesPort('28000'), 28000)
  for (const input of ['0', '65536', 'abc', '1234.5']) assert.throws(() => servicesPort(input))
  assert.equal(
    downloadUrl({ port: 27016, lan: true, listed: true }, { host: 'example.test', servicePort: 28000 }),
    'http://example.test:28000/servers/27016/'
  )
})
test('a slow file holds its slot while writes keep completing past 90 seconds', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'nostalgia-slow-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'map.bsp')
  await writeFile(file, Buffer.alloc(192 * 1024))
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const transfer = transferQueue(1)
  const next = t.mock.fn(async () => {})
  let elapsed = 0
  const slow = transfer(progress =>
    sendFile(
      file,
      {
        async write() {
          t.mock.timers.tick(50000)
          elapsed += 50000
          assert.equal(next.mock.callCount(), 0)
        }
      },
      progress
    )
  )
  const waiting = transfer(next)
  await Promise.all([slow, waiting])
  assert.ok(elapsed > 90000)
  assert.equal(next.mock.callCount(), 1)
})

test('a stalled web download releases its slot for the next player', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const transfer = transferQueue(1)
  const stalled = transfer(() => new Promise<void>(() => {}))
  const next = t.mock.fn(async () => {})
  const waiting = transfer(next)
  assert.equal(next.mock.callCount(), 0)
  t.mock.timers.tick(90000)
  await assert.rejects(stalled, /download timed out/)
  await waiting
  assert.equal(next.mock.callCount(), 1)
})

test('queued transfers release capacity after errors', async () => {
  const queue = transferQueue(2)
  let active = 0,
    peak = 0
  await Promise.allSettled(
    Array.from({ length: 10 }, (_, i) =>
      queue(async () => {
        peak = Math.max(peak, ++active)
        await new Promise(resolve => setImmediate(resolve))
        active--
        if (i % 2) throw Error('cancelled')
      })
    )
  )
  assert.equal(peak, 2)
  assert.equal(active, 0)
})

test('local tickets expire and only grant datagrams to the matching game and origin', () => {
  const local = localAccess()
  const other = localAccess()
  const games = new Map<number, Game>([
    [27015, { local, sessions: new Set() }],
    [27016, { local: other, sessions: new Set() }]
  ])
  const origin = 'https://game.lan'
  const site = 'https://nostalgia-games-server.download'
  const now = Date.now()
  const ticket = local.issue(origin, now)!
  assert.ok(ticket)
  assert.equal(local.issue('http://game.lan'), undefined)
  assert.equal(local.issue('null'), undefined)
  assert.ok(local.accepts(origin, ticket, now + 59999))
  assert.ok(!local.accepts(origin, ticket, now + 60000))
  const route = (port: number, from: string, path: string) =>
    playRoute({ origin: from, ':path': `/servers/${port}/play${path}` }, site, games)
  assert.deepEqual(route(27015, origin, '/' + ticket), { game: games.get(27015), port: 27015, content: undefined })
  assert.equal(route(27016, origin, '/' + ticket), undefined)
  assert.equal(route(27015, site, '/' + ticket), undefined)
  assert.equal(route(27015, origin, '/' + ticket + '0'), undefined)
  assert.equal(route(27015, site, ''), undefined)
  assert.equal(route(27015, origin, ''), undefined)
})

test('a listed game takes the site and the game client without a ticket, and nobody else', () => {
  const site = 'https://nostalgia-games-server.download'
  const content = Object.assign(async () => ({ kind: 'missing' as const }), { close: async () => {} })
  const games = new Map<number, Game>([
    [27960, { content, sessions: new Set() }],
    [27961, { local: localAccess(), sessions: new Set() }]
  ])
  const route = (port: number, from: string) =>
    playRoute({ origin: from, ':path': `/servers/${port}/play` }, site, games)?.port
  assert.equal(route(27960, site), 27960)
  assert.equal(route(27960, 'app://nostalgia'), 27960)
  assert.equal(route(27961, 'app://nostalgia'), undefined)
  for (const other of ['https://evil.test', 'app://nostalgia.evil', 'null', ''])
    assert.equal(route(27960, other), undefined)
})

test('an unlisted Docker game can use WebTransport without advertising public web play', async t => {
  const port = await freePort()
  const host = createServices(port)
  t.after(() => host.detach(27015))
  const origin = 'http://localhost:3210'
  await host.attach(27015, '127.0.0.1', { file: () => undefined, status: () => undefined }, undefined, () => {}, true)
  const endpoint = host.localPlay(27015, origin)
  assert.ok(host.available(27015))
  assert.equal(endpoint?.gamePort, 27015)
  assert.equal(endpoint?.servicePort, port)
  assert.equal(endpoint?.fingerprints.length, 2)
  assert.equal(host.registration(27015).fingerprints, undefined)
  assert.equal(host.localPlay(27016, origin), undefined)
  await host.detach(27015)
  assert.equal(host.localPlay(27015, origin), undefined)
})

/** A port free for both TCP and UDP, which the listener opens together. Windows sets ranges of each aside on its own. */
async function freePort(): Promise<number> {
  for (let tries = 0; tries < 50; tries++) {
    const udp = dgram.createSocket('udp4')
    await new Promise<void>(resolve => udp.bind(0, '127.0.0.1', resolve))
    const { port } = udp.address()
    const tcp = net.createServer()
    const free = await new Promise<boolean>(resolve => {
      tcp.once('error', () => resolve(false)).listen(port, '127.0.0.1', () => resolve(true))
    })
    if (free) await new Promise(resolve => tcp.close(resolve))
    await new Promise<void>(resolve => udp.close(resolve))
    if (free) return port
  }
  throw Error('No port is free for both TCP and UDP.')
}
const handlers = { file: () => undefined, status: () => undefined }
const arena: SiteState = {
  game: 'quake3',
  where: { folder: '', root: '', edition: 'demo', playerFiles: 'server' },
  server: {
    game: 'quake3',
    mode: 'q3ffa',
    name: 'Arena',
    map: 'q3dm17',
    players: 0,
    slots: 8,
    port: 27960,
    edition: 'demo',
    ownFiles: false,
    locked: false
  },
  joinPassword: ''
}

test("a game's answers follow what its server says of itself", async () => {
  let state = arena
  const answers = contentOf(() => state)
  assert.deepEqual(await answers('server.json', ''), { kind: 'json', body: arena.server })
  state = { ...arena, server: null }
  assert.deepEqual(await answers('server.json', ''), { kind: 'missing' })
  await answers.close()
})

test('a game is open to the site while its listener runs, and a desktop app without one says it is not', async t => {
  const docker = createServices(await freePort())
  t.after(() => docker.detach(27960))
  await docker.attach(
    27960,
    '127.0.0.1',
    handlers,
    () => arena,
    () => {}
  )
  assert.equal(docker.registration(27960).fingerprints?.length, 2)

  t.mock.method(console, 'error', () => {})
  const desktop = createServices(await freePort(), undefined, join(tmpdir(), 'nostalgia-no-listener'))
  t.after(() => desktop.detach(27960))
  await desktop.attach(
    27960,
    '127.0.0.1',
    handlers,
    () => arena,
    () => {}
  )
  assert.equal(desktop.registration(27960).fingerprints, undefined)
  assert.equal(desktop.available(27960), false)
})

test('a server the network reaches opens the listener wider for all, and one for this computer stays there', async t => {
  const lan = Object.values(networkInterfaces())
    .flat()
    .find(item => item?.family === 'IPv4' && !item.internal)?.address
  if (!lan) return t.skip('no network')
  const port = await freePort()
  const host = createServices(port)
  t.after(async () => {
    await host.detach(27015)
    await host.detach(27016)
  })
  const get = (at: string, game: number) =>
    fetch(`http://${at}:${port}/servers/${game}/nostalgia/status?nonce=abcdefghijklmnop`).then(({ status }) => status)
  await host.attach(27015, '127.0.0.1', handlers, undefined, () => {})
  await assert.rejects(get(lan, 27015), 'nothing listens there')
  await host.attach(27016, '0.0.0.0', handlers, undefined, () => {})
  // 503: the server is there, and offline.
  assert.deepEqual(
    [await get('127.0.0.1', 27015), await get('127.0.0.1', 27016), await get(lan, 27016)],
    [503, 503, 503]
  )
  assert.equal(await get(lan, 27015), 404, 'still for this computer alone')
})

test('two game routes share a live QUIC listener, rotate together and detach independently', async t => {
  const port = await freePort()
  const host = createServices(port)
  const base = `http://127.0.0.1:${port}`
  const get = (prefix: string) => fetch(`${base}${prefix}/nostalgia/status?nonce=abcdefghijklmnop`)
  const changed = t.mock.fn()
  const start = Date.now()
  t.mock.timers.enable({ apis: ['setInterval'] })
  async function attach(gamePort: number) {
    const state = { port: gamePort, name: 'Server ' + gamePort, map: 'de_test', players: 1, slots: 12, amxx: false }
    await host.attach(
      gamePort,
      '127.0.0.1',
      {
        file: () => undefined,
        status: () => ({
          ...state,
          version: 'dev',
          bots: 0,
          game: 'cs16',
          mode: 'classic',
          ...host.registration(gamePort)
        })
      },
      () => ({
        game: 'cs16',
        folders: { dir: import.meta.dirname, mod: 'cstrike', game: '', server: '' },
        server: { ...state, mode: 'classic', locked: false },
        joinPassword: ''
      }),
      changed,
      true
    )
  }
  try {
    await Promise.all([attach(27015), attach(27016)])
    const localPins = () => host.localPlay(27015, 'https://game.lan')?.fingerprints
    const before = host.registration(27015)
    assert.deepEqual(localPins(), before.fingerprints)
    assert.equal(before.fingerprints?.length, 2)
    assert.deepEqual(host.registration(27016), before)
    assert.equal(changed.mock.callCount(), 0)
    assert.equal((await get('')).status, 404)
    assert.equal((await get('/servers/27017')).status, 404)
    assert.equal((await get('/servers/27016')).status, 200)
    t.mock.method(Date, 'now', () => start + 11 * 86400000)
    t.mock.timers.tick(60000)
    await host.finished()
    assert.equal(host.registration(27016).fingerprints?.[0], before.fingerprints?.[1])
    assert.equal(changed.mock.callCount(), 2)
    // A new game can trigger the next rotation before the periodic timer runs.
    const rotated = host.registration(27015)
    assert.deepEqual(localPins(), rotated.fingerprints)
    t.mock.method(Date, 'now', () => start + 21 * 86400000)
    await attach(27017)
    assert.equal(host.registration(27017).fingerprints?.[0], rotated.fingerprints?.[1])
    assert.deepEqual(localPins(), host.registration(27017).fingerprints)
    assert.equal(changed.mock.callCount(), 4)
    t.mock.timers.tick(60000)
    await host.finished()
    assert.equal(changed.mock.callCount(), 4)
    await host.detach(27015)
    assert.equal((await get('/servers/27015')).status, 404)
    assert.equal((await get('/servers/27016')).status, 200)
  } finally {
    await host.detach(27015)
    await host.detach(27016)
    await host.detach(27017)
  }
  await assert.rejects(get('/servers/27016'))
})

test('downloads share one speed, and what was not used is not saved up', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let now = 0
  const pace = pacer(1000, () => now)
  const sent: string[] = []
  const send = (name: string, bytes: number) => pace(bytes).then(() => sent.push(name))
  const pass = async (ms: number) => {
    now += ms
    t.mock.timers.tick(ms)
    await new Promise(resolve => setImmediate(resolve))
  }
  void send('one', 100)
  void send('two', 100)
  void send('three', 100)
  await pass(0)
  assert.deepEqual(sent, ['one'])
  await pass(99)
  assert.deepEqual(sent, ['one'])
  await pass(1)
  assert.deepEqual(sent, ['one', 'two'])
  await pass(100)
  assert.deepEqual(sent, ['one', 'two', 'three'])
  // After a quiet minute the next two still go one after the other.
  await pass(60_000)
  void send('four', 100)
  void send('five', 100)
  await pass(0)
  assert.deepEqual(sent.slice(3), ['four'])
  await pass(100)
  assert.deepEqual(sent.slice(3), ['four', 'five'])
})

test('a part of a file is framed as a file of its own, and never reaches past the end', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'nostalgia-part-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'pak0.pk3')
  await writeFile(file, '0123456789')
  async function part(start: number, end: number) {
    const parts: Buffer[] = []
    const writer = { write: async (data?: Uint8Array) => void parts.push(Buffer.from(data!)) }
    await sendFile(file, writer, () => {}, { start, end })
    return [parts[0]?.readUInt32BE(), Buffer.concat(parts.slice(1)).toString()]
  }
  assert.deepEqual(await part(0, 4), [4, '0123'])
  assert.deepEqual(await part(4, 8), [4, '4567'])
  assert.deepEqual(await part(8, 12), [2, '89'])
  assert.deepEqual(await part(12, 16), [0, ''])
})

test('web file replies stay framed across replacement, growth, truncation and empty files', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'nostalgia-web-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'map.bsp')
  async function reply(text: string, change: () => Promise<void>) {
    await writeFile(file, text)
    const parts: Buffer[] = []
    await sendFile(
      file,
      {
        async write(data) {
          parts.push(Buffer.from(data!))
          if (parts.length === 1) await change()
        }
      },
      () => {}
    )
    assert.equal(parts[0]?.readUInt32BE(), text.length)
    assert.equal(Buffer.concat(parts.slice(1)).toString(), text)
  }
  await reply('old', async () => {
    await rename(file, file + '.old')
    await writeFile(file, 'a new file')
  })
  await reply('old', () => appendFile(file, 'more'))
  await reply('', () => appendFile(file, 'later'))
  await assert.rejects(
    reply('old', () => truncate(file, 1)),
    /truncated/
  )
})
