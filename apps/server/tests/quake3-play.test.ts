// A Quake III Arena server's side of the page that plays on it: the server as the page shows it, the packs a player's
// game needs, and those packs over HTTP from the server's play/.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { pageFiles } from '../src/games/idtech3/play.ts'
import { defaults } from '../src/games/quake3/config.ts'
import { CODE_PACK } from '../src/games/quake3/engine.ts'
import {
  createQuake3Play,
  packFile,
  playFiles,
  playServer,
  type PackSource,
  type Quake3PlayServer
} from '../src/games/quake3/play.ts'
import { createWebServer, type FleetBackend, type ServerBackend } from '../src/web/http.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-quake3-play-${name}-`))

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

function write(file: string, text = ''): string {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
  return file
}

/** The demo in a host's game folder, and an engine folder whose server packed its game code. */
function folders() {
  const where: PackSource = {
    folder: temp('game'),
    root: path.join(temp('engine'), 'engine-v1'),
    edition: 'demo',
    playerFiles: 'server'
  }
  const own = path.join(where.root, 'home', 'demoq3')
  write(path.join(where.folder, 'demoq3', 'pak0.pk3'), 'the demo')
  write(path.join(own, CODE_PACK), 'game code')
  return { where, own }
}

const SERVER: Quake3PlayServer = {
  game: 'quake3',
  mode: 'q3ffa',
  name: 'Nostalgia Arena',
  map: 'q3dm17',
  players: 2,
  slots: 8,
  port: 27960,
  edition: 'demo',
  ownFiles: false,
  locked: false
}

test('the play page joins a server only while it is online, and is told what the server says of itself', () => {
  const settings = { ...defaults('q3tdm'), name: 'Saved name', port: 27961 }
  assert.equal(playServer({ state: { status: 'Offline' }, settings, edition: 'demo' }), null)
  assert.equal(playServer({ state: { status: 'Starting' }, settings, edition: 'demo' }), null)
  assert.equal(playServer({ state: { status: 'Online' }, settings, edition: null }), null)
  assert.deepEqual(playServer({ state: { status: 'Online' }, settings, edition: 'full' }), {
    game: 'quake3',
    mode: 'q3tdm',
    name: 'Saved name',
    map: 'q3dm7',
    players: 0,
    slots: 8,
    port: 27961,
    edition: 'full',
    ownFiles: false,
    locked: false
  })
  const answered = { status: 'Online', name: 'Live name', map: 'q3dm1', players: 3, slots: 6 } as const
  assert.deepEqual(playServer({ state: answered, settings, edition: 'demo' }), {
    game: 'quake3',
    mode: 'q3tdm',
    name: 'Live name',
    map: 'q3dm1',
    players: 3,
    slots: 6,
    port: 27961,
    edition: 'demo',
    ownFiles: false,
    locked: false
  })
})

test("a player's game needs every pack the server reads, and nothing else in its folders", async () => {
  const { where, own } = folders()
  // A pack a host added, named as they liked: the server reads it, so players need it too.
  write(path.join(where.folder, 'demoq3', 'My maps (2).pk3'), 'maps')
  // What a server's folders also hold, which no player gets: settings (with the remote console's password), loose
  // code, folders, and files that only look like packs.
  write(path.join(own, 'q3config_server.cfg'), 'seta rconPassword "secret"')
  write(path.join(own, 'vm', 'qagame.qvm'))
  write(path.join(own, 'folder.pk3', 'inside.pk3'))
  write(path.join(where.folder, 'demoq3', 'notes.pk3.txt'))
  write(path.join(where.folder, 'demoq3', '.hidden.pk3'))
  write(path.join(where.folder, 'baseq3', 'pak1.pk3'), 'another edition')
  const files = await playFiles(where)
  assert.equal(files?.base, 'demoq3')
  assert.deepEqual(
    files?.packs.map(({ name, size }) => [name, size]),
    [
      ['My maps (2).pk3', 4],
      ['pak0.pk3', 8],
      [CODE_PACK, 9]
    ]
  )
  assert.equal(files?.packs[1]?.tag, sha256('the demo'))
  assert.equal((await packFile(where, 'pak0.pk3'))?.file, path.join(where.folder, 'demoq3', 'pak0.pk3'))
  for (const name of [
    'q3config_server.cfg',
    'vm/qagame.qvm',
    'folder.pk3',
    'folder.pk3/inside.pk3',
    '../demoq3/pak0.pk3',
    '..\\pak0.pk3',
    'notes.pk3.txt',
    '.hidden.pk3',
    'My maps (2).pk3/',
    'pak1.pk3',
    '.pk3',
    ''
  ])
    assert.equal(await packFile(where, name), undefined, name)

  // The full game beside the demo changes nothing for players of a server that still plays the demo.
  write(path.join(where.folder, 'baseq3', 'pak0.pk3'), 'the full game')
  assert.deepEqual(await playFiles(where), files)
  const full = await playFiles({ ...where, edition: 'full' })
  assert.deepEqual(
    full?.packs.map(pack => pack.name),
    ['pak0.pk3', 'pak1.pk3']
  )
  assert.equal(full?.base, 'baseq3')
  assert.equal(await playFiles({ ...where, edition: null }), null)
})

test("a host may have players bring the full game's main pack: it is listed, and never sent under any name", async () => {
  const where: PackSource = { ...folders().where, edition: 'full' }
  const full = path.join(where.folder, 'baseq3')
  write(path.join(full, 'pak0.pk3'), 'the full game')
  write(path.join(full, 'pak1.pk3'), 'the patch')
  const own: PackSource = { ...where, playerFiles: 'own' }
  const listed = async (from: PackSource) => (await playFiles(from))?.packs.map(pack => [pack.name, pack.own])
  assert.deepEqual(await listed(own), [
    ['pak0.pk3', true],
    ['pak1.pk3', undefined]
  ])
  assert.equal((await playFiles(own))?.packs[0]?.tag, sha256('the full game'), 'what the player’s copy has to be')
  // Where the file system takes one name for the other, this is the same file.
  for (const name of ['pak0.pk3', 'PAK0.PK3', 'Pak0.pk3']) assert.equal(await packFile(own, name), undefined, name)
  assert.ok(await packFile(own, 'pak1.pk3'), 'the rest comes from the server')
  assert.deepEqual(await listed(where), [
    ['pak0.pk3', undefined],
    ['pak1.pk3', undefined]
  ])
  assert.ok(await packFile(where, 'pak0.pk3'))

  const settings = { ...defaults('q3ffa'), playerFiles: 'own' as const }
  const state = { status: 'Online' } as const
  assert.equal(playServer({ state, settings, edition: 'full' })?.ownFiles, true)
  assert.equal(playServer({ state, settings, edition: 'demo' })?.ownFiles, false, 'the demo is free to pass on')
  const demo = folders()
  assert.ok(await packFile({ ...demo.where, playerFiles: 'own' }, 'pak0.pk3'))
})

test("a pack in the server's own folder comes before the host's of the same name", async () => {
  const { where, own } = folders()
  assert.equal((await packFile(where, 'pak0.pk3'))?.tag, sha256('the demo'))
  write(path.join(own, 'pak0.pk3'), 'the server’s own')
  const after = await packFile(where, 'pak0.pk3')
  assert.equal(after?.file, path.join(own, 'pak0.pk3'))
  assert.equal(after?.tag, sha256('the server’s own'))
  assert.equal((await playFiles(where))?.packs.length, 2, 'listed once')
})

test('a pack is known by what it holds: the same on every server, and another once it is written again', async () => {
  const { where } = folders()
  const other = folders()
  const tag = async (at: PackSource) => (await packFile(at, 'pak0.pk3'))?.tag
  const file = path.join(where.folder, 'demoq3', 'pak0.pk3')
  const later = (seconds: number) => {
    const time = new Date(fs.statSync(file).mtimeMs + seconds * 1000)
    fs.utimesSync(file, time, time)
  }
  assert.equal(await tag(where), await tag(other.where))
  later(5)
  assert.equal(await tag(where), sha256('the demo'), 'copied again')
  write(file, 'THE DEMO')
  later(10)
  assert.equal(await tag(where), sha256('THE DEMO'), 'the same size, other contents')
  fs.rmSync(file)
  assert.equal(await tag(where), undefined, 'one that went away is only missing')
})

async function serve(running: () => Quake3PlayServer | null, page?: string, where = folders().where) {
  const ui = temp('ui')
  write(path.join(ui, 'index.html'), '<!doctype html><title>Nostalgia Server</title>')
  const backend: ServerBackend = { handlers: {} as ServerBackend['handlers'], server: new EventEmitter() }
  const fleet: FleetBackend = {
    handlers: {} as FleetBackend['handlers'],
    events: new EventEmitter(),
    server: id => (id === 1 ? backend : undefined),
    first: () => 1
  }
  const host = createQuake3Play({ ...(page ? { page } : {}), where: () => where, running })
  host.connect = () => ({ gamePort: 27960, servicePort: 27023, fingerprints: ['a'.repeat(64)], ticket: 'ticket' })
  const server = createWebServer(fleet, ui, id => (id === 1 ? host : undefined))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/servers/1/play/`
  const close = () => {
    server.close()
    server.closeAllConnections()
  }
  return { base, close, where }
}

test("a server's play/ tells the page which server it joins, and gives it a ticket for the bridge", async () => {
  let running: Quake3PlayServer | null = null
  const { base, close } = await serve(() => running)
  try {
    const stopped = await fetch(base + 'server.json')
    assert.equal(stopped.status, 503)
    running = SERVER
    const answer = await fetch(base + 'server.json')
    assert.equal(answer.status, 200)
    assert.equal(answer.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await answer.json(), SERVER)
    const origin = new URL(base).origin
    const ticket = await fetch(base + 'connect', { method: 'POST', headers: { origin } })
    assert.equal(((await ticket.json()) as { ticket: string }).ticket, 'ticket')
    // An image without the page's files: the server's Play button stays away.
    assert.equal((await fetch(base, { method: 'HEAD' })).status, 404)
    assert.equal((await fetch(base + 'index.html')).status, 404)
  } finally {
    close()
  }
})

test("a server's play/ lists its packs and sends them, once for as long as a pack stays the same", async () => {
  const { base, close, where } = await serve(() => SERVER)
  try {
    const listed = await fetch(base + 'files.json')
    assert.equal(listed.status, 200)
    const files = (await listed.json()) as { base: string; packs: { name: string; size: number; tag: string }[] }
    assert.deepEqual(files, await playFiles(where))
    const [demo] = files.packs
    assert.ok(demo)

    const plain = await fetch(base + 'files/pak0.pk3')
    assert.equal(plain.status, 200)
    assert.equal(await plain.text(), 'the demo')
    assert.equal(plain.headers.get('content-type'), 'application/octet-stream')
    assert.equal(plain.headers.get('content-length'), '8')
    assert.equal(plain.headers.get('etag'), `"${demo.tag}"`)
    assert.equal(plain.headers.get('cache-control'), 'no-cache', 'without its tag the browser asks each time')
    assert.equal(plain.headers.get('x-content-type-options'), 'nosniff')

    const tagged = await fetch(`${base}files/pak0.pk3?v=${demo.tag}`)
    assert.equal(await tagged.text(), 'the demo')
    assert.match(tagged.headers.get('cache-control') ?? '', /immutable/, 'by its tag the browser keeps it')
    const stale = await fetch(base + 'files/pak0.pk3?v=older')
    assert.equal(stale.headers.get('cache-control'), 'no-cache')
    await stale.arrayBuffer()

    const same = await fetch(base + 'files/pak0.pk3', { headers: { 'if-none-match': `"${demo.tag}"` } })
    assert.equal(same.status, 304)
    assert.equal(await same.text(), '')
    const head = await fetch(base + 'files/pak0.pk3', { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(head.headers.get('content-length'), '8')
    assert.equal(await head.text(), '')

    assert.equal(await (await fetch(`${base}files/${CODE_PACK}`)).text(), 'game code')
    fs.writeFileSync(path.join(where.folder, 'demoq3', 'My maps (2).pk3'), 'maps')
    assert.equal(await (await fetch(`${base}files/${encodeURIComponent('My maps (2).pk3')}`)).text(), 'maps')
    for (const path of ['files/', 'files/q3config.cfg', 'files/..%2Fdemoq3%2Fpak0.pk3', 'files/%', 'files/nope.pk3'])
      assert.ok([400, 404].includes((await fetch(base + path)).status), path)

    const none = await serve(() => SERVER, undefined, { ...where, folder: temp('empty'), edition: null })
    try {
      assert.equal((await fetch(none.base + 'files.json')).status, 503)
      assert.equal((await fetch(none.base + 'files/pak0.pk3')).status, 404)
    } finally {
      none.close()
    }
  } finally {
    close()
  }
})

test("a server's play/ sends the rest of a pack whose download broke off", async () => {
  const { base, close, where } = await serve(() => SERVER)
  try {
    const [demo] = (await playFiles(where))?.packs ?? []
    assert.ok(demo)
    const from = (search: string) => fetch(`${base}files/pak0.pk3?${search}`)
    const rest = await from(`v=${demo.tag}&at=4`)
    assert.equal(rest.status, 200)
    assert.equal(rest.headers.get('content-length'), '4')
    assert.equal(rest.headers.get('content-type'), 'application/octet-stream')
    assert.equal(rest.headers.get('cache-control'), 'no-store', 'the browser would take it for the pack')
    assert.equal(rest.headers.get('etag'), null)
    assert.equal(await rest.text(), 'demo')
    assert.equal(await (await from(`v=${demo.tag}&at=0`)).text(), 'the demo')
    // Past its end, no place at all, or of a pack that has changed since: the parts wouldn't fit together.
    for (const search of [`v=${demo.tag}&at=8`, `v=${demo.tag}&at=-1`, `v=${demo.tag}&at=`, 'v=older&at=4', 'at=4'])
      assert.equal((await from(search)).status, 404, search)
  } finally {
    close()
  }
})

test("a server's play/ serves the page's own files, and nothing else from its folder", async () => {
  const page = temp('page')
  write(path.join(page, 'index.html'), '<!doctype html>')
  write(path.join(page, 'ioquake3.wasm'), 'wasm')
  write(path.join(page, 'art', 'q3ffa.webp'), 'picture')
  write(path.join(page, 'cabin.woff2'), 'letters')
  write(path.join(page, 'play.js.map'), 'map')
  const { base, close } = await serve(() => SERVER, page)
  try {
    const head = await fetch(base, { method: 'HEAD' })
    assert.equal(head.status, 200, 'which is how the control page knows to show Play')
    const index = await fetch(base)
    assert.equal(index.headers.get('content-type'), 'text/html; charset=utf-8')
    assert.equal(await index.text(), '<!doctype html>')
    const again = await fetch(base, { headers: { 'if-none-match': index.headers.get('etag') ?? '' } })
    assert.equal(again.status, 304)
    const wasm = await fetch(base + 'ioquake3.wasm')
    assert.equal(wasm.headers.get('content-type'), 'application/wasm')
    assert.equal(wasm.headers.get('cache-control'), 'no-cache', 'a new image brings a new engine')
    assert.equal(await (await fetch(base + 'art/q3ffa.webp')).text(), 'picture')
    const letters = await fetch(base + 'cabin.woff2')
    assert.equal(letters.headers.get('content-type'), 'font/woff2')
    for (const name of ['play.js.map', 'art/', 'art', '..%2Fsecret', 'missing.js'])
      assert.equal((await fetch(base + name)).status, 404, name)
    assert.equal((await fetch(base + 'files.json')).status, 200, 'the packs are still there')
  } finally {
    close()
  }
})

test('a folder without a page gives no files', () => {
  assert.equal(pageFiles(path.join(temp('none'), 'missing')).size, 0)
  const half = temp('half')
  write(path.join(half, 'play.js'))
  assert.equal(pageFiles(half).size, 0)
})
