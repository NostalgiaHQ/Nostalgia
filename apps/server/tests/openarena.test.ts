// OpenArena's module (src/games/openarena): its settings and maps, the download of its packs, ioquake3's command line, and
// what it does for a server while it runs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import type { RunTools } from '../src/games/driver.ts'
import { heard } from '../src/games/idtech3/chat.ts'
import { ENGINE_ENV, SERVER } from '../src/games/quake3/engine.ts'
import { defaultLimits, defaults, validate } from '../src/games/openarena/config.ts'
import { botLimit } from '../src/games/openarena/bots.ts'
import { downloadPacks } from '../src/games/openarena/download.ts'
import { openArenaDriver } from '../src/games/openarena/driver.ts'
import { CODE_ENV, codeFile, engine } from '../src/games/openarena/engine.ts'
import { hasGameData, missingPacks } from '../src/games/openarena/game-folder.ts'
import { openarena } from '../src/games/openarena/game.ts'
import { checkData, plan } from '../src/games/openarena/launch.ts'
import { ALL_MAPS, mapGroups, mapsFor } from '../src/games/openarena/maps.ts'
import { GAME_TYPES, type OpenArenaMode } from '../src/games/openarena/modes.ts'
import { formatLimit, LIMIT_LABELS, limitUnused, stepLimit } from '../src/games/openarena/options.ts'
import { COMMON_PACK, mapPack, type PacksPin, PACKS_PIN, SERVER_PACK } from '../src/games/openarena/packs-pin.ts'
import { begin, changeMap, configure, online, type OpenArenaRun, rotate } from '../src/games/openarena/run.ts'
import type { Limits, OpenArenaSettings } from '../src/games/openarena/settings.ts'
import type { Progress } from '../src/shared/types.ts'

const MODES = Object.keys(GAME_TYPES) as OpenArenaMode[]

function temp(t: TestContext, name: string): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-openarena-${name}-`))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  return folder
}

function write(file: string, data: string | Uint8Array = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, data)
}

/** A game folder with every pack, each as large as it should be but empty: sparse, so it takes no room on the disk. */
function gameFolder(t: TestContext): string {
  const folder = temp(t, 'game')
  fs.mkdirSync(path.join(folder, 'baseoa'))
  for (const [name, { size }] of Object.entries(PACKS_PIN.files)) {
    const file = path.join(folder, 'baseoa', name)
    fs.writeFileSync(file, '')
    fs.truncateSync(file, size)
  }
  return folder
}

/** Runs `task` with builds on this computer in place of the pinned downloads. */
async function withBuilds(t: TestContext, task: () => Promise<void>): Promise<void> {
  const build = temp(t, 'build')
  write(path.join(build, SERVER), 'server')
  write(path.join(build, 'code.pk3'), 'code')
  const before = { [ENGINE_ENV]: process.env[ENGINE_ENV], [CODE_ENV]: process.env[CODE_ENV] }
  Object.assign(process.env, { [ENGINE_ENV]: build, [CODE_ENV]: path.join(build, 'code.pk3') })
  try {
    await task()
  } finally {
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

test('each mode has settings of its own that pass their check, on maps it offers', () => {
  assert.deepEqual(openarena.modes.map(({ id }) => id).toSorted(), MODES.toSorted())
  for (const mode of MODES) {
    const made = defaults(mode)
    assert.equal(made.mode, mode)
    assert.deepEqual(validate(made), made)
    assert.equal(made.pool.length, 3)
    for (const { map } of made.pool) assert.ok(mapsFor(mode).includes(map), `${mode} offers ${map}`)
    for (const map of mapsFor(mode)) assert.ok(ALL_MAPS.includes(map), map)
    assert.equal(new Set(mapsFor(mode)).size, mapsFor(mode).length, `${mode} offers each map once`)
  }
  assert.throws(() => defaults('q3ffa'), /OpenArena's modes/)
  assert.throws(() => validate({ ...defaults(), mode: 'q3ffa' }), /OpenArena's modes/)
  assert.throws(() => validate({ ...defaults(), map: 'q3dm17' }), /supported map/)
  const flags = validate({ ...defaults('oaffa'), mode: 'oactf' })
  assert.equal(flags.map, defaults('oactf').map, 'a mode change takes the server to a map of the new mode')
})

test('there is a pack for each map and none besides, and the selectors show each map once', () => {
  assert.deepEqual(
    Object.keys(PACKS_PIN.files).toSorted(),
    [COMMON_PACK, SERVER_PACK, ...ALL_MAPS.map(mapPack)].toSorted()
  )
  for (const { size, sha256 } of Object.values(PACKS_PIN.files)) {
    assert.ok(size > 0)
    assert.match(sha256, /^[0-9a-f]{64}$/)
  }
  assert.equal(ALL_MAPS.length, 52)
  assert.deepEqual(
    mapGroups(ALL_MAPS)
      .flatMap(({ maps }) => maps)
      .toSorted(),
    ALL_MAPS.toSorted()
  )
  assert.deepEqual(
    mapGroups(mapsFor('oactf')).map(({ label }) => label),
    ['Maps with two bases']
  )
})

test('limits are checked, and each mode says which of them it does not count', () => {
  const made = defaults('oaelim')
  assert.deepEqual(validate({ ...made, limits: undefined }).limits, defaultLimits('oaelim'))
  assert.throws(() => validate({ ...made, limits: { ...made.limits, rounds: 100 } }), /number of rounds from 0 to 99/)
  assert.throws(() => validate({ ...made, limits: { ...made.limits, minutes: 1.5 } }), /time limit/)
  assert.throws(() => validate({ ...made, limits: null }), /frag limit/)
  const counted = (mode: OpenArenaMode) =>
    (Object.keys(LIMIT_LABELS) as (keyof Limits)[]).filter(limit => !limitUnused(limit, mode))
  assert.deepEqual(MODES.map(counted), [
    ['frags', 'minutes'],
    ['frags', 'minutes'],
    ['frags', 'minutes'],
    ['minutes', 'captures'],
    ['minutes', 'rounds']
  ])
  assert.equal(formatLimit('rounds', 1), '1 round')
  assert.equal(formatLimit('rounds', 0), 'No limit')
  assert.equal(stepLimit('rounds', 8, 1), 10)
})

/** A release of two small packs, from a server that fails its first `fail` answers. */
async function release(t: TestContext, fail = 0) {
  const packs = { 'oa-1-common.pk3': Buffer.alloc(3000, 1), 'oa-3-map-oa_dm1.pk3': Buffer.alloc(500, 2) }
  const asked: string[] = []
  let left = fail
  const server = http.createServer((request, response) => {
    asked.push(request.url ?? '')
    const data = packs[path.basename(request.url ?? '') as keyof typeof packs]
    if (left-- > 0 || !data) response.writeHead(503).end()
    else response.end(data)
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const files = Object.entries(packs).map(([name, data]) => [
    name,
    { size: data.length, sha256: createHash('sha256').update(data).digest('hex') }
  ])
  const pin: PacksPin = { release: 'packs-test', files: Object.fromEntries(files) }
  return { packs, asked, pin, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}

test('the download brings each pack, tries again after a failure, and goes on where it stopped', async t => {
  const { packs, asked, pin, url } = await release(t, 1)
  const folder = temp(t, 'download')
  const told: (Progress | null)[] = []
  const run = (signal = new AbortController().signal) =>
    downloadPacks(
      folder,
      () => {},
      signal,
      value => told.push(value),
      pin,
      url
    )
  await run()
  for (const [name, data] of Object.entries(packs))
    assert.ok(fs.readFileSync(path.join(folder, 'baseoa', name)).equals(data), name)
  assert.deepEqual(asked, [
    '/packs-test/oa-1-common.pk3',
    '/packs-test/oa-1-common.pk3',
    '/packs-test/oa-3-map-oa_dm1.pk3'
  ])
  assert.deepEqual(fs.readdirSync(folder), ['baseoa'], 'nothing else is left')
  assert.equal(told.at(-1), null)
  for (const value of told) if (value) assert.equal(value.total, 3500, 'progress is over all of them')

  // One pack is gone and another was cut short: only these come again.
  asked.length = 0
  fs.truncateSync(path.join(folder, 'baseoa/oa-3-map-oa_dm1.pk3'), 100)
  assert.deepEqual(missingPacks(folder, pin), ['oa-3-map-oa_dm1.pk3'])
  await run()
  assert.deepEqual(asked, ['/packs-test/oa-3-map-oa_dm1.pk3'])
  await assert.rejects(() => {
    fs.rmSync(path.join(folder, 'baseoa/oa-3-map-oa_dm1.pk3'))
    return run(AbortSignal.abort())
  }, /was stopped/)
})

test('a pack that is not the released one never reaches the game folder', async t => {
  const { pin, url } = await release(t)
  const folder = temp(t, 'wrong')
  const wrong: PacksPin = {
    release: pin.release,
    files: { 'oa-1-common.pk3': { size: 3000, sha256: '0'.repeat(64) } }
  }
  await assert.rejects(
    downloadPacks(
      folder,
      () => {},
      new AbortController().signal,
      () => {},
      wrong,
      url
    ),
    /Cannot download oa-1-common\.pk3 \(download verification failed\)/
  )
  assert.deepEqual(fs.readdirSync(folder), [])
})

test('the engine is the server with the game code where it reads it, and starts with the settings', async t => {
  const root = path.join(temp(t, 'engine'), 'engine-v1')
  const folder = gameFolder(t)
  const settings: OpenArenaSettings = { ...defaults('oaelim'), folder, port: 27961, joinPassword: 'moss-42' }
  assert.equal(hasGameData(folder), true)
  assert.throws(() => plan(settings, root), /Install the engine first/)
  await withBuilds(t, async () => {
    await engine.install(root, () => {})
    assert.equal(engine.outdated(root), false, 'a build this computer brought is never outdated')
  })
  assert.equal(engine.installed(root), true)
  assert.equal(fs.readFileSync(codeFile(root), 'utf8'), 'code')
  assert.equal(engine.outdated(root), true)

  const { args, file } = plan(settings, root)
  assert.equal(file, path.join(root, SERVER))
  const value = (name: string) => args[args.indexOf(name) + 1]
  assert.equal(value('g_gametype'), '8')
  assert.equal(value('capturelimit'), String(settings.limits.rounds), 'the game ends Elimination by this one')
  assert.equal(value('com_basegame'), 'baseoa')
  assert.equal(value('dedicated'), '1')
  assert.equal(value('+map'), 'oa_shouse')
  assert.ok(!value('g_voteNames')?.includes('g_gametype'), 'players do not vote on the mode')
  assert.ok(!args.join(' ').includes('moss-42'), 'the password is in no command line')
  assert.equal(
    args[plan({ ...defaults('oactf'), folder }, root).args.indexOf('capturelimit') + 1],
    String(defaultLimits('oactf').captures)
  )

  fs.rmSync(path.join(folder, 'baseoa', mapPack('oa_thor')))
  fs.rmSync(path.join(folder, 'baseoa', mapPack('delta')))
  assert.throws(() => checkData(folder), /Missing baseoa\/oa-3-map-delta\.pk3 and 1 more/)
  assert.throws(() => checkData(''), /Choose the folder/)
})

/** A running server that keeps the lines it is sent. */
function running(mode: OpenArenaMode, extra: Partial<OpenArenaSettings> = {}) {
  const sent: string[] = []
  const run: OpenArenaRun = {
    settings: { ...defaults(mode), ...extra },
    notes: begin({ args: [] }),
    link: { send: line => void sent.push(line) }
  }
  return { run, sent }
}

test('saved settings reach a running server, with only the limits its mode counts', () => {
  const { run } = running('oaelim')
  const { settings } = run
  assert.deepEqual(configure(run, settings, false), [])
  assert.deepEqual(configure(run, { ...settings, name: 'Moss', limits: { ...settings.limits, rounds: 3 } }, false), [
    'set sv_hostname "Moss"',
    'set capturelimit 3'
  ])
  assert.deepEqual(configure(run, { ...settings, limits: { ...settings.limits, captures: 3 } }, false), [])
})

test('bots fill the teams of the team modes, and two at most play in Tournament', () => {
  const bots = { enabled: true, fill: 6, skill: 2, playWhenEmpty: true }
  const lines = (mode: OpenArenaMode) => {
    const { run, sent } = running(mode, { bots })
    online(run, [])
    return sent
  }
  assert.deepEqual(
    lines('oaelim'),
    Array.from({ length: 6 }, (_, i) => `addbot random 3 ${i % 2 ? 'blue' : 'red'}`)
  )
  assert.deepEqual(lines('oaffa'), Array(6).fill('addbot random 3'))
  assert.equal(lines('oaduel').length, 2)
  assert.equal(botLimit('oaduel', 8), 2)
})

test("a player's line and chat are read as the game writes them", () => {
  const { run } = running('oatdm')
  const line = '0 n\\Moss\\t\\2\\model\\liz\\hmodel\\liz\\g_redteam\\\\g_blueteam\\\\c1\\4\\id\\ABC'
  assert.equal(heard(run, `ClientUserinfoChanged: ${line}`), undefined)
  assert.deepEqual(run.notes.clients.get(0), { name: 'Moss', bot: false, side: 'blue' })
  heard(run, 'say: Moss: hello')
  assert.deepEqual(heard(run, 'Moss\x19: hello'), { from: 'player', name: 'Moss', text: 'hello' })
})

test('the rotation changes to maps the mode offers', t => {
  const folder = gameFolder(t)
  const { run, sent } = running('oactf', { folder })
  assert.equal(changeMap(run, 'oa_thor'), 'map oa_thor')
  assert.throws(() => changeMap(run, 'oa_dm1'), /Choose a map/)
  const changed: string[] = []
  const tools: RunTools = { log: () => {}, changeMap: map => void changed.push(map) }
  rotate(run, { next: 'oa_thor', until: 20_000, players: 1 }, tools, 0)
  assert.deepEqual(sent, ['say Next map: oa_thor, in 20 seconds.'])
  rotate(run, { next: 'oa_thor', until: 20_000, players: 1 }, tools, 20_000)
  assert.deepEqual(changed, ['oa_thor'])
})

test('it is free for any host to download, and is on no public list of its engine', () => {
  assert.equal(openArenaDriver.canDownload(), true)
  assert.equal(openarena.publicList, null)
  assert.ok(!('licence' in openarena.files.download), 'the GPL asks nothing of who only plays')
})
