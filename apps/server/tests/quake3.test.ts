// Quake III Arena's module (src/games/quake3): its settings and maps, the files it runs on, ioquake3's command line, the
// status query, and what it does for a server while it runs.
import assert from 'node:assert/strict'
import { PASSWORD_FILE } from '../src/games/password-file.ts'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import dgram from 'node:dgram'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import zlib from 'node:zlib'
import { engineDigest } from '../scripts/install-engine.ts'
import { installStamped } from '../scripts/install-quake3-engine.ts'
import { isReleaseTag, pinOf, WEB_CLIENT, withQuake3Pin } from '../scripts/pin-quake3-engine.ts'
import type { RunTools } from '../src/games/driver.ts'
import { defaultLimits, defaults, validate } from '../src/games/quake3/config.ts'
import { quake3Driver } from '../src/games/quake3/driver.ts'
import { QUAKE3_ENGINE_PIN, type Quake3EnginePin } from '../src/games/quake3/engine-pin.ts'
import {
  build as engineBuild,
  builds as engineBuilds,
  CODE_PACK,
  copyBuild,
  ENGINE_ENV,
  engine,
  install,
  installed,
  outdated,
  packCode,
  RELEASE_FILE,
  SERVER
} from '../src/games/quake3/engine.ts'
import { editionIn, hasGameData } from '../src/games/quake3/game-folder.ts'
import { quake3 } from '../src/games/quake3/game.ts'
import { checkData, modeProblem, plan } from '../src/games/quake3/launch.ts'
import { ALL_MAPS, DEMO_MAPS, mapGroups, mapsFor, startingMaps } from '../src/games/quake3/maps.ts'
import { formatLimit, limitSteps, limitUnused, stepLimit } from '../src/games/quake3/options.ts'
import { pk3 } from '../src/games/quake3/pk3.ts'
import { parseStatus, plainName, query, queryPlayers } from '../src/games/quake3/query.ts'
import { begin, changeMap, configure, editionPlayed, online, type Quake3Run, rotate } from '../src/games/quake3/run.ts'
import { WARNING } from '../src/games/rotation.ts'
import type { Edition, Quake3Settings } from '../src/games/quake3/settings.ts'
import { defaults as defaultsAny, savedGame, validate as validateAny } from '../src/main/config.ts'
import { builds as cs16Builds, tar } from '../src/main/runtime.ts'
import { Server } from '../src/main/server.ts'
import { modeOf, withMode } from '../src/shared/games.ts'
import { imageEngine, seedEngine, STAMP } from '../src/web/seed.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-quake3-${name}-`))

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/** A game folder with an edition's first pack, as a host's own copy has it. */
function gameFolder(edition: Edition): string {
  const folder = temp('game')
  if (edition === 'full') fullGame(folder)
  else write(path.join(folder, 'demoq3', 'pak0.pk3'))
  return folder
}

/** Puts the full game's nine packs in a game folder. */
function fullGame(folder: string): void {
  for (let number = 0; number <= 8; number++) write(path.join(folder, 'baseq3', `pak${number}.pk3`))
}

/** A build of ioquake3 as its build folder has it, and an engine folder it was installed into. */
function engineFolder(): { build: string; root: string } {
  const build = temp('build')
  write(path.join(build, SERVER), 'server')
  for (const name of ['qagame.qvm', 'cgame.qvm', 'ui.qvm']) write(path.join(build, 'baseq3', 'vm', name), name)
  const root = path.join(temp('engine'), 'engine-v1')
  copyBuild(build, root)
  return { build, root }
}

const settings = (extra: Partial<Quake3Settings> = {}): Quake3Settings => ({ ...defaults('q3ffa'), ...extra })

/**
 * The files of a zip archive as text, read by the format's own layout and not by the code that wrote it: the directory
 * its last record points to, then each file where the directory says it is.
 */
function unzip(archive: Buffer): Record<string, string> {
  const end = archive.length - 22
  assert.equal(archive.readUInt32LE(end), 0x06054b50, 'the archive ends with its end record')
  let at = archive.readUInt32LE(end + 16)
  assert.equal(at + archive.readUInt32LE(end + 12), end, 'the directory runs up to the end record')
  const files: Record<string, string> = {}
  for (let index = 0; index < archive.readUInt16LE(end + 10); index++) {
    assert.equal(archive.readUInt32LE(at), 0x02014b50, 'a directory record')
    const length = archive.readUInt16LE(at + 28)
    const name = archive.toString('utf8', at + 46, at + 46 + length)
    const local = archive.readUInt32LE(at + 42)
    assert.equal(archive.readUInt32LE(local), 0x04034b50, "the file's own header is where the directory says")
    assert.equal(archive.toString('utf8', local + 30, local + 30 + archive.readUInt16LE(local + 26)), name)
    const start = local + 30 + length + archive.readUInt16LE(local + 28)
    const data = zlib.inflateRawSync(archive.subarray(start, start + archive.readUInt32LE(at + 20)))
    assert.equal(data.length, archive.readUInt32LE(at + 24))
    assert.equal(zlib.crc32(data), archive.readUInt32LE(at + 16))
    files[name] = data.toString()
    at += 46 + length + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32)
  }
  assert.equal(at, end)
  return files
}

test('each mode starts on a map the demo has, except Capture the Flag, which the demo lacks', () => {
  for (const { id } of quake3.modes) {
    const made = defaults(id)
    assert.equal(made.game, 'quake3')
    assert.equal(made.mode, id)
    assert.ok(mapsFor(made.mode).includes(made.map), `${id} offers its first map`)
    assert.deepEqual(validate(made), made, `${id}'s defaults pass their own check unchanged`)
    assert.deepEqual(made.limits, defaultLimits(made.mode))
    for (const { map } of made.pool) assert.ok(mapsFor(made.mode).includes(map), `${id} offers ${map}`)
  }
  assert.deepEqual(
    (['q3ffa', 'q3tdm', 'q3duel'] as const).map(mode => [
      startingMaps(mode).map,
      DEMO_MAPS.includes(defaults(mode).map)
    ]),
    [
      ['q3dm17', true],
      ['q3dm7', true],
      ['q3tourney2', true]
    ]
  )
  assert.deepEqual(mapsFor('q3ctf'), ['q3ctf1', 'q3ctf2', 'q3ctf3', 'q3ctf4'])
  assert.deepEqual(mapsFor('q3ctf', 'demo'), [])
  assert.deepEqual(mapsFor('q3ffa', 'demo'), ['q3dm1', 'q3dm7', 'q3dm17', 'q3tourney2'])
  assert.deepEqual(mapsFor('q3duel', 'demo'), ['q3tourney2', 'q3dm1', 'q3dm7', 'q3dm17'], 'its own maps come first')
  assert.equal(new Set(ALL_MAPS).size, 30)
  assert.throws(() => defaults('classic'), /Quake III Arena's modes/)
})

test('the map selectors group the maps by kind', () => {
  assert.deepEqual(mapGroups(['q3dm17', 'q3tourney2', 'q3ctf1', 'q3dm1']), [
    { label: 'Arenas', maps: ['q3dm17', 'q3dm1'] },
    { label: 'Tournament maps', maps: ['q3tourney2'] },
    { label: 'Capture the Flag maps', maps: ['q3ctf1'] }
  ])
  assert.deepEqual(mapGroups(['q3ctf2']), [{ label: 'Capture the Flag maps', maps: ['q3ctf2'] }])
})

test('settings are checked: the mode, the limits, and maps the mode offers', () => {
  const made = settings()
  assert.throws(() => validate({ ...made, mode: 'classic' }), /Quake III Arena's modes/)
  assert.throws(() => validate({ ...made, map: 'de_dust2' }), /supported map/)
  assert.throws(() => validate({ ...made, limits: { ...made.limits, frags: -1 } }), /frag limit from 0 to 999/)
  assert.throws(() => validate({ ...made, limits: { ...made.limits, minutes: 181 } }), /time limit from 0 to 180/)
  assert.throws(() => validate({ ...made, limits: { ...made.limits, captures: 1.5 } }), /capture limit from 0 to 99/)
  assert.throws(() => validate({ ...made, limits: null }), /frag limit/)
  const { limits: _limits, ...old } = made
  assert.deepEqual(validate(old).limits, defaultLimits('q3ffa'), "settings saved without limits get the mode's own")
  const { playerFiles, ...older } = made
  assert.equal(playerFiles, 'server', 'a new server sends its players every file')
  assert.equal(validate(older).playerFiles, 'server')
  assert.equal(validate({ ...made, playerFiles: 'own' }).playerFiles, 'own')
  for (const wrong of ['', 'nobody', null, 1])
    assert.throws(() => validate({ ...made, playerFiles: wrong }), /where players get the full game/)
  // A mode change takes the server off the maps the new mode lacks, and keeps a rotation going.
  const flags = validate({
    ...made,
    mode: 'q3ctf',
    rotate: true,
    pool: [
      { map: 'q3dm17', minutes: 10 },
      { map: 'q3dm1', minutes: 10 }
    ]
  })
  assert.equal(flags.map, 'q3ctf1')
  assert.deepEqual(
    flags.pool.map(entry => entry.map),
    ['q3ctf1', 'q3ctf2', 'q3ctf3']
  )
  assert.equal(validate({ ...made, mode: 'q3duel' }).map, 'q3dm17', 'a map both modes offer stays')
  // Nostalgia Server's own check sends them to this game by their `game`, and makes a new server's by its mode.
  assert.deepEqual(validateAny(made), made)
  assert.deepEqual(defaultsAny('q3tdm'), defaults('q3tdm'))
})

test("a settings file names its server's game, and one that names none is Counter-Strike's", () => {
  const file = path.join(temp('settings'), 'server.json')
  assert.equal(savedGame(file), 'cs16', 'no file')
  fs.writeFileSync(file, JSON.stringify(settings()))
  assert.equal(savedGame(file), 'quake3')
  for (const text of ['{"game":"chess"}', '{"name":"From before there were games"}', 'null', '{']) {
    fs.writeFileSync(file, text)
    assert.equal(savedGame(file), 'cs16', text)
  }
})

test('a server changes mode within Quake III Arena only', () => {
  const made = settings()
  const teams = withMode(made, 'q3tdm')
  assert.equal(modeOf(teams), 'q3tdm')
  assert.equal(modeOf(made), 'q3ffa', 'the settings given are left as they were')
  assert.throws(() => withMode(made, 'zombie'), /Choose one of Quake III Arena's modes/)
  assert.throws(() => withMode(defaultsAny('classic'), 'q3ffa'), /Choose one of Counter-Strike 1\.6's modes/)
})

test('a folder holds the full game, the demo or neither, and the full game where it has both', () => {
  assert.equal(editionIn(''), null)
  assert.equal(editionIn(temp('empty')), null)
  const demo = gameFolder('demo')
  assert.equal(editionIn(demo), 'demo')
  assert.equal(hasGameData(demo), true)
  write(path.join(demo, 'baseq3', 'pak0.pk3'))
  assert.equal(editionIn(demo), 'demo', 'the full game needs its patch too')
  fullGame(demo)
  assert.equal(editionIn(demo), 'full')
  const folderNamedAsPack = temp('odd')
  fs.mkdirSync(path.join(folderNamedAsPack, 'baseq3', 'pak0.pk3'), { recursive: true })
  assert.equal(hasGameData(folderNamedAsPack), false)
  assert.equal(quake3Driver.hasData(gameFolder('full')), true)
})

test('the demo runs its four maps and no Capture the Flag; anything else needs the full game', () => {
  const demo = gameFolder('demo')
  const full = gameFolder('full')
  assert.throws(() => checkData('', 'q3dm17'), /Choose the folder with the game files first/)
  assert.throws(() => checkData(temp('empty'), 'q3dm17'), /Missing baseq3\/pak0\.pk3 \(the full game\) or demoq3/)
  checkData(demo, 'q3dm17')
  assert.throws(() => checkData(demo, 'q3dm6'), /q3dm6 is not in the demo\. It needs the full game\./)
  checkData(full, 'q3dm6')
  // A CD's copy has the main pack alone.
  const disc = temp('disc')
  write(path.join(disc, 'baseq3', 'pak0.pk3'))
  write(path.join(disc, 'baseq3', 'pak2.pk3'))
  assert.equal(hasGameData(disc), false)
  assert.throws(
    () => checkData(disc, 'q3dm17'),
    /^Error: baseq3 lacks pak1\.pk3, pak3\.pk3, pak4\.pk3, .*pak8\.pk3\. The full game needs id Software's free 1\.32 patch/
  )
  assert.match(modeProblem({ mode: 'q3ctf', folder: demo }) ?? '', /Capture the Flag needs the full game/)
  assert.equal(modeProblem({ mode: 'q3ctf', folder: full }), undefined)
  assert.equal(modeProblem({ mode: 'q3ffa', folder: demo }), undefined)
  assert.equal(modeProblem({ mode: 'q3ctf', folder: '' }), undefined, 'the host may still bring the full game')
})

test("the engine is installed from a build on this computer, and counts as installed with the server's game code", async () => {
  const { build, root } = engineFolder()
  assert.equal(installed(root), true)
  assert.deepEqual(fs.readdirSync(path.join(root, 'vm')).toSorted(), ['cgame.qvm', 'qagame.qvm', 'ui.qvm'])
  await developerBuild(build, () => assert.equal(engine.outdated(root), false))
  fs.rmSync(path.join(root, 'vm', 'qagame.qvm'))
  assert.equal(installed(root), false, 'the server cannot start without its game code')
  assert.throws(() => copyBuild(temp('nothing'), root), /has no ioq3ded/)

  const fresh = path.join(temp('engine'), 'engine-v1')
  const lines: string[] = []
  await developerBuild(build, () => engine.install(fresh, line => lines.push(line)))
  assert.equal(installed(fresh), true)
  assert.deepEqual(lines, ['ioquake3 and its game code installed.'])
  assert.equal(fs.existsSync(path.join(fresh, RELEASE_FILE)), false, 'it is no release')
})

/** Runs `run` with NOSTALGIA_QUAKE3_ENGINE naming `folder`, or unset without one. */
async function developerBuild<T>(folder: string | undefined, run: () => T | Promise<T>): Promise<T> {
  const before = process.env[ENGINE_ENV]
  try {
    if (folder === undefined) delete process.env[ENGINE_ENV]
    else process.env[ENGINE_ENV] = folder
    return await run()
  } finally {
    if (before === undefined) delete process.env[ENGINE_ENV]
    else process.env[ENGINE_ENV] = before
  }
}

/** This system's file of an engine release, as the fork's CI packs it: the server, its game code and the licence. */
function releaseArchive(server = 'server'): Buffer {
  const folder = temp('release')
  write(path.join(folder, SERVER), server)
  for (const name of ['qagame.qvm', 'cgame.qvm', 'ui.qvm']) write(path.join(folder, 'baseq3', 'vm', name), name)
  write(path.join(folder, 'COPYING.txt'), 'licence')
  const archive = path.join(temp('archive'), 'build.tar.gz')
  execFileSync(tar, ['-czf', archive, '-C', folder, SERVER, 'baseq3', 'COPYING.txt'])
  return fs.readFileSync(archive)
}

/** Answers downloads with `served` and pins `pinned` as this system's file. Returns the pin and the addresses asked. */
function release(t: TestContext, pinned: Buffer, served = pinned): { pin: Quake3EnginePin; requests: string[] } {
  const requests: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    requests.push(String(input))
    return new Response(new Uint8Array(served))
  })
  const file = { size: pinned.length, sha256: createHash('sha256').update(pinned).digest('hex') }
  return { pin: { release: 'engine-test', commit: '', files: { [engineBuild ?? '']: file } }, requests }
}

const noLog = (): void => {}

test(
  'the pinned build is downloaded from the fork, checked, and installed beside what the server keeps',
  { skip: !engineBuild },
  async t => {
    const { pin, requests } = release(t, releaseArchive())
    const root = path.join(temp('engine'), 'engine-v1')
    write(path.join(root, 'home', 'demoq3', 'q3config_server.cfg'), 'kept')
    const lines: string[] = []
    await developerBuild(undefined, () => install(root, line => lines.push(line), undefined, pin))

    assert.equal(installed(root), true)
    assert.equal(fs.readFileSync(path.join(root, SERVER), 'utf8'), 'server')
    if (process.platform !== 'win32') assert.ok(fs.statSync(path.join(root, SERVER)).mode & 0o100, 'it can be run')
    assert.deepEqual(fs.readdirSync(path.join(root, 'vm')).toSorted(), ['cgame.qvm', 'qagame.qvm', 'ui.qvm'])
    assert.equal(fs.readFileSync(path.join(root, 'home', 'demoq3', 'q3config_server.cfg'), 'utf8'), 'kept')
    assert.equal(fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8'), 'engine-test\n')
    assert.deepEqual(requests, [
      `https://github.com/NostalgiaHQ/Nostalgia-ioquake3/releases/download/engine-test/${engineBuild}`
    ])
    assert.deepEqual(lines, ['Downloading and verifying ioquake3…', 'ioquake3 and its game code installed.'])
    assert.deepEqual(fs.readdirSync(path.dirname(root)), ['engine-v1'], 'the download is cleared away')

    await developerBuild(undefined, () => {
      assert.equal(outdated(root, pin), false)
      assert.equal(outdated(root, { ...pin, release: 'engine-next' }), true)
    })
  }
)

test(
  'a download other than the pinned one is refused, from the backup too, and the engine stays as it was',
  { skip: !engineBuild },
  async t => {
    const { pin, requests } = release(t, releaseArchive(), releaseArchive('another server'))
    const { root } = engineFolder()
    fs.writeFileSync(path.join(root, RELEASE_FILE), 'engine-old\n')
    await developerBuild(undefined, () =>
      assert.rejects(install(root, noLog, undefined, pin), /download verification failed/)
    )
    assert.deepEqual(requests, [
      `https://github.com/NostalgiaHQ/Nostalgia-ioquake3/releases/download/engine-test/${engineBuild}`,
      `https://downloads.nostalgia-games-server.download/ioquake3-engine-test/${engineBuild}`
    ])
    assert.equal(fs.readFileSync(path.join(root, SERVER), 'utf8'), 'server')
    assert.equal(fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8'), 'engine-old\n')
    assert.deepEqual(fs.readdirSync(path.dirname(root)), ['engine-v1'])
  }
)

test("an engine that names no release is outdated, unless it is a developer's own build", async () => {
  const { build, root } = engineFolder()
  const pin: Quake3EnginePin = { release: 'engine-test', commit: '', files: {} }
  await developerBuild(undefined, () => assert.equal(outdated(root, pin), true))
  await developerBuild(build, () => assert.equal(outdated(root, pin), false))
  await developerBuild(undefined, () => assert.equal(outdated(temp('empty'), pin), false, 'nothing is installed'))
})

test(
  "the image's ioquake3 is stamped, and is copied into a Quake III Arena server's engine folder",
  { skip: !engineBuild },
  async t => {
    const { pin } = release(t, releaseArchive())
    t.mock.method(console, 'log', () => {})
    const seed = path.join(temp('image'), 'quake3-engine-v1')
    await developerBuild(undefined, () => installStamped(seed, pin))
    assert.equal(fs.readFileSync(path.join(seed, STAMP), 'utf8'), engineDigest(seed) + '\n')

    const engine = temp('counter-strike')
    const seeds = { cs16: engine, quake3: seed, hldm: engine }
    assert.equal(imageEngine('quake3', seeds), seed)
    assert.equal(imageEngine('quake3', { ...seeds, quake3: temp('none') }), null, 'a build outside the image has none')
    assert.equal(imageEngine('cs16', seeds), engine, "Counter-Strike's is always asked for")
    assert.equal(imageEngine('hldm', seeds), engine, 'and so is the one Half-Life shares with it')

    const root = path.join(temp('engine'), 'engine-v1')
    write(path.join(root, 'home', 'demoq3', 'q3config_server.cfg'), 'kept')
    assert.equal(seedEngine(seed, root), true)
    assert.equal(installed(root), true)
    assert.equal(fs.readFileSync(path.join(root, 'home', 'demoq3', 'q3config_server.cfg'), 'utf8'), 'kept')
    await developerBuild(undefined, () => assert.equal(outdated(root, pin), false, 'it names its release'))
    assert.equal(seedEngine(seed, root), false, 'the same engine is not copied again')
  }
)

test('every system the desktop app ships for has an engine of both games, in the pinned release', () => {
  assert.deepEqual(Object.keys(engineBuilds).toSorted(), Object.keys(cs16Builds).toSorted())
  for (const file of Object.values(engineBuilds)) assert.ok(QUAKE3_ENGINE_PIN.files[file], file)
})

test("a pin names every archive of the fork's release, and needs each system's server and the browser client", () => {
  const asset = (name: string) => ({ name, size: name.length, sha256: 'c'.repeat(64) })
  const names = [...new Set(Object.values(engineBuilds)), WEB_CLIENT]
  const pin = pinOf('engine-2027-01-20', 'abc', [...names.map(asset), asset('SHA256SUMS')])
  assert.deepEqual(Object.keys(pin.files).toSorted(), names.toSorted(), 'the list of sums is no archive')
  assert.deepEqual(pin.files[WEB_CLIENT], { size: WEB_CLIENT.length, sha256: 'c'.repeat(64) })
  assert.throws(
    () => pinOf('engine-2027-01-20', 'abc', names.slice(1).map(asset)),
    /engine-2027-01-20 has no ioq3ded-linux-x64\.tar\.gz/
  )

  const text = withQuake3Pin("// Why.\nexport const QUAKE3_ENGINE_PIN: Quake3EnginePin = { release: 'old' }\n", pin)
  assert.ok(text.startsWith('// Why.\nexport const QUAKE3_ENGINE_PIN: Quake3EnginePin = {\n'))
  assert.ok(!text.includes("'old'"))
  assert.match(text, /release: 'engine-2027-01-20',\n {2}commit: 'abc'/)
  assert.match(text, /'ioquake3-web\.tar\.gz': \{\n {6}size: 19,\n {6}sha256: 'c{64}'/)
  assert.throws(() => withQuake3Pin('nothing here', pin), /no QUAKE3_ENGINE_PIN/)
})

test("a release of the ioquake3 fork is named by its date, with a number from the day's second one on", () => {
  for (const tag of ['engine-2026-12-26', 'engine-2026-12-26.2', 'engine-2026-12-26.10'])
    assert.ok(isReleaseTag(tag), tag)
  for (const tag of ['engine-2026-12-26.1', 'engine-2026-12-26.', 'engine-2026-12-26-2', 'v1', 'engine-2026-12-26.2;x'])
    assert.ok(!isReleaseTag(tag), tag)
})

test("the command line starts ioquake3 on the host's files, writing only to the engine folder", () => {
  const { root } = engineFolder()
  const folder = gameFolder('demo')
  const launch = plan(
    settings({
      name: 'Nostalgia Arena',
      folder,
      port: 27961,
      slots: 12,
      limits: { frags: 30, minutes: 10, captures: 5 }
    }),
    root
  )
  assert.equal(launch.file, path.join(root, SERVER))
  assert.equal(launch.options.cwd, root)
  assert.equal(launch.console, undefined, 'the console is the standard streams')
  const pairs = Object.fromEntries(
    launch.args.flatMap((arg, index) => (arg === '+set' ? [[launch.args[index + 1], launch.args[index + 2]]] : []))
  )
  assert.deepEqual(pairs, {
    fs_basepath: folder,
    fs_homepath: path.join(root, 'home'),
    com_basegame: 'demoq3',
    dedicated: '1',
    net_ip: '127.0.0.1',
    net_port: '27961',
    sv_hostname: 'Nostalgia Arena',
    sv_maxclients: '12',
    g_gametype: '0',
    fraglimit: '30',
    timelimit: '10',
    capturelimit: '5',
    // Without it, the team modes leave everyone watching: the browser has no Quake menu to pick a side in.
    g_teamAutoJoin: '1',
    bot_nochat: '1',
    sv_pure: '1',
    com_ansiColor: '1'
  })
  assert.deepEqual(launch.args.slice(-2), ['+map', 'q3dm17'])
  // The engine's game code goes where the server reads it before the demo's own, as a pack: a pure server's players
  // run only what its packs hold.
  assert.deepEqual(fs.readdirSync(path.join(root, 'home', 'demoq3')).sort(), [PASSWORD_FILE, CODE_PACK].sort())
  assert.deepEqual(unzip(fs.readFileSync(path.join(root, 'home', 'demoq3', CODE_PACK))), {
    'vm/cgame.qvm': 'cgame.qvm',
    'vm/qagame.qvm': 'qagame.qvm',
    'vm/ui.qvm': 'ui.qvm'
  })

  const full = gameFolder('full')
  const listed = plan(settings({ folder: full, lan: true, listed: true, mode: 'q3ctf', map: 'q3ctf2' }), root).args
  const value = (name: string) => listed[listed.indexOf(name) + 1]
  assert.deepEqual(
    ['com_basegame', 'dedicated', 'net_ip', 'g_gametype'].map(value),
    ['baseq3', '1', '0.0.0.0', '4'],
    "a listed server isn't announced on ioquake3's public list"
  )
  assert.ok(fs.existsSync(path.join(root, 'home', 'baseq3', CODE_PACK)))
  assert.deepEqual(
    (['q3ffa', 'q3duel', 'q3tdm'] as const).map(mode => {
      const args = plan(settings({ ...defaults(mode), folder: full }), root).args
      return args[args.indexOf('g_gametype') + 1]
    }),
    ['0', '1', '3']
  )
})

test('a pk3 is a zip archive of its files in the order of their names, the same bytes each time', () => {
  const big = 'frag '.repeat(4000)
  const entries = [
    { name: 'vm/ui.qvm', data: Buffer.from(big) },
    { name: 'vm/cgame.qvm', data: Buffer.from('cgame') },
    { name: 'empty.cfg', data: Buffer.alloc(0) }
  ]
  const archive = pk3(entries)
  assert.deepEqual(unzip(archive), { 'empty.cfg': '', 'vm/cgame.qvm': 'cgame', 'vm/ui.qvm': big })
  assert.deepEqual(Object.keys(unzip(archive)), ['empty.cfg', 'vm/cgame.qvm', 'vm/ui.qvm'])
  assert.ok(archive.length < big.length / 10, 'the files are deflated')
  assert.ok(archive.equals(pk3(entries.toReversed())), 'whatever order they were given in')
  assert.deepEqual(unzip(pk3([])), {})
})

test("the game code's pack is written again only when the engine's code changes, so players keep their copy", () => {
  const { root } = engineFolder()
  const folder = path.join(root, 'home', 'demoq3')
  const file = packCode(root, folder)
  assert.equal(file, path.join(folder, CODE_PACK))
  assert.ok(CODE_PACK.toLowerCase() > 'pak9.pk3', "its name sorts after the game's own packs, so its code wins")
  const old = new Date(Date.UTC(2020, 0, 1))
  fs.utimesSync(file, old, old)
  packCode(root, folder)
  assert.equal(fs.statSync(file).mtimeMs, old.getTime(), 'the same code leaves the pack alone')
  write(path.join(root, 'vm', 'cgame.qvm'), 'newer cgame')
  packCode(root, folder)
  assert.notEqual(fs.statSync(file).mtimeMs, old.getTime())
  assert.equal(unzip(fs.readFileSync(file))['vm/cgame.qvm'], 'newer cgame')
})

test('a server without its files, its maps or its engine does not start', () => {
  const { root } = engineFolder()
  const demo = gameFolder('demo')
  assert.throws(() => plan(settings(), root), /Choose the folder with the game files first/)
  assert.throws(() => plan(settings({ folder: demo, map: 'q3dm6' }), root), /q3dm6 is not in the demo/)
  assert.throws(
    () =>
      plan(
        settings({
          folder: demo,
          rotate: true,
          pool: [
            { map: 'q3dm17', minutes: 10 },
            { map: 'q3dm12', minutes: 10 }
          ]
        }),
        root
      ),
    /q3dm12 is not in the demo/
  )
  assert.throws(
    () => plan(settings({ folder: demo }), path.join(temp('none'), 'engine-v1')),
    /Install the engine first/
  )
  assert.throws(() => plan({ ...settings({ folder: demo }), name: 'bad; quit' }, root), /short name/)
})

const HEADER = '\xff\xff\xff\xff'
const answer = (text: string) => Buffer.from(HEADER + text, 'latin1')
const STATUS =
  'statusResponse\n\\sv_hostname\\^1Nostalgia ^7Arena\\mapname\\q3dm17\\sv_maxclients\\12\\g_gametype\\0\\fraglimit\\20\n' +
  '7 48 "^4Ann"\n-2 0 "Sarge"\n0 999 "a ""quoted"" name"\n'

test("a status answer gives the server's name, map and players, with bots told by their missing ping", () => {
  assert.deepEqual(parseStatus(answer(STATUS)), {
    info: { name: 'Nostalgia Arena', map: 'q3dm17', players: 3, slots: 12, bots: 1 },
    players: [
      { name: 'Ann', score: 7, seconds: 0, bot: false },
      { name: 'Sarge', score: -2, seconds: 0, bot: true },
      { name: 'a ""quoted"" name', score: 0, seconds: 0, bot: false }
    ]
  })
  assert.deepEqual(parseStatus(answer('statusResponse\n\\mapname\\q3dm1\\sv_maxclients\\8\n')), {
    info: { name: '', map: 'q3dm1', players: 0, slots: 8, bots: 0 },
    players: []
  })
  for (const other of [
    Buffer.alloc(0),
    answer('infoResponse\n\\mapname\\q3dm1\\sv_maxclients\\8\n'),
    Buffer.from('statusResponse\n\\mapname\\q3dm1\\sv_maxclients\\8\n', 'latin1'),
    answer('statusResponse\n\\sv_maxclients\\8\n'),
    answer('statusResponse\n\\mapname\\q3dm1\\sv_maxclients\\many\n')
  ])
    assert.equal(parseStatus(other), undefined)
  assert.equal(plainName('^1Red^7 and ^^'), 'Red and ^^')
})

test('the query asks a server on this computer with getstatus, and gives up on one that says nothing', async t => {
  const socket = dgram.createSocket('udp4')
  t.after(() => socket.close())
  const asked: string[] = []
  socket.on('message', (packet, from) => {
    asked.push(packet.toString('latin1'))
    socket.send(answer(STATUS), from.port, from.address)
  })
  await new Promise<void>(resolve => socket.bind(0, '127.0.0.1', resolve))
  const { port } = socket.address()
  assert.deepEqual(await query(port), { name: 'Nostalgia Arena', map: 'q3dm17', players: 3, slots: 12, bots: 1 })
  assert.equal((await queryPlayers(port))?.length, 3)
  assert.deepEqual(asked, [HEADER + 'getstatus\n', HEADER + 'getstatus\n'])

  const silent = dgram.createSocket('udp4')
  t.after(() => silent.close())
  await new Promise<void>(resolve => silent.bind(0, '127.0.0.1', resolve))
  assert.equal(await query(silent.address().port), undefined)
  assert.equal(await query(0), undefined)
})

/** A running server as its game sees it, with the lines it was sent and what it asked of Nostalgia Server. */
function running(extra: Partial<Quake3Settings> = {}) {
  const sent: string[] = []
  const logged: string[] = []
  const changed: string[] = []
  const run: Quake3Run = {
    settings: settings({ folder: gameFolder('demo'), ...extra }),
    notes: begin({ args: ['+set', 'com_basegame', 'demoq3'] }),
    link: { send: line => sent.push(line) }
  }
  const tools: RunTools = { log: message => logged.push(message), changeMap: map => changed.push(map) }
  return { run, sent, logged, changed, tools }
}

test('a save reaches a running server through its console: the name and the limits that changed', () => {
  const { run } = running()
  const next = { ...run.settings, name: 'Arena Two', limits: { ...run.settings.limits, frags: 40, captures: 3 } }
  assert.deepEqual(configure(run, next, false), [
    'set sv_hostname "Arena Two"',
    'set fraglimit 40',
    'set capturelimit 3'
  ])
  assert.deepEqual(configure(run, run.settings, false), [])
  run.notes.announced = 'q3dm1 5'
  configure(run, run.settings, true)
  assert.equal(run.notes.announced, undefined, 'a changed rotation is announced again')
  assert.equal(quake3Driver.downloadFrom('http://203.0.113.7:27960/'), '', 'the server names no download address')
  assert.deepEqual(quake3Driver.commands(run), ['status', 'serverinfo'])
})

test("a map change goes to a map of the server's mode that its files have", () => {
  const { run } = running()
  assert.equal(changeMap(run, 'q3dm7'), 'map q3dm7')
  assert.throws(() => changeMap(run, 'q3ctf1'), /Choose a map this server offers/)
  assert.throws(() => changeMap(run, 'q3dm6'), /not in the demo/)
  assert.throws(() => changeMap(run, 'q3dm17; quit'), /Choose a map this server offers/)
})

test('a server that runs on the demo stays on it when the full game arrives in its folder', () => {
  const { root } = engineFolder()
  const { run, logged, changed, tools } = running()
  const { folder } = run.settings
  const server = new Server(() => plan(run.settings, root))
  const control = quake3Driver.control({
    root,
    bundle: null,
    pack: () => null,
    dir: root,
    server,
    settings: () => run.settings,
    save: next => next,
    snapshot: () => assert.fail('it needs no snapshot'),
    changed: () => {},
    download: () => assert.fail('it downloads nothing')
  })
  run.notes = begin(plan(run.settings, root))
  server.run = { ...run, link: undefined }
  assert.equal(control.stale?.(), false)
  fullGame(folder)

  assert.equal(editionPlayed(run, folder), 'demo')
  assert.equal(control.stale?.(), true)
  assert.deepEqual(control.view(), { edition: 'demo' })
  assert.deepEqual(control.status?.(), { edition: 'demo' })
  assert.deepEqual(control.maps(run.settings), mapsFor('q3ffa', 'demo'))
  assert.throws(() => control.checkMap(run.settings, 'q3dm6'), /not in the demo/, 'a save for the running server')
  assert.throws(() => changeMap(run, 'q3dm6'), /not in the demo/)
  rotate(run, { next: 'q3dm6', until: 600_000, players: 1 }, tools, 590_000)
  assert.match(logged.at(-1) ?? '', /not in the demo/)
  assert.deepEqual(changed, [])

  server.run = null
  assert.equal(control.stale?.(), false, 'a stopped server has nothing to restart')
  assert.equal(editionPlayed(null, folder), 'full')
  assert.deepEqual(control.view(), { edition: 'full' })
  assert.deepEqual(control.maps(run.settings), mapsFor('q3ffa'))
  control.checkMap(run.settings, 'q3dm6')
  const next = plan(run.settings, root)
  assert.equal(editionPlayed({ ...run, notes: begin(next) }, folder), 'full', 'its next start is on it')
})

test('players get the time since they were first seen, and those who left are forgotten', () => {
  const { run } = running()
  const ann = { name: 'Ann', score: 3, seconds: 0, bot: false }
  const bot = { name: 'Sarge', score: 1, seconds: 0, bot: true }
  assert.deepEqual(online(run, [ann], 10_000).roster, [{ ...ann, seconds: 0 }])
  assert.deepEqual(online(run, [ann, bot], 75_500).roster, [
    { ...ann, seconds: 65 },
    { ...bot, seconds: 0 }
  ])
  assert.deepEqual(online(run, [bot], 80_000).roster, [{ ...bot, seconds: 4 }])
  assert.deepEqual(online(run, [ann, bot], 90_000).roster?.[0], { ...ann, seconds: 0 }, 'back after leaving')
  assert.deepEqual(online(run, undefined, 95_000).roster, [])
})

test('the rotation tells the players once, half a minute ahead, then changes the map', () => {
  const { run, sent, logged, changed, tools } = running()
  const due = { next: 'q3dm7', until: 600_000, players: 2 }
  rotate(run, due, tools, due.until - WARNING - 1)
  assert.deepEqual(sent, [], 'too early to say')
  rotate(run, due, tools, due.until - 20_000)
  rotate(run, due, tools, due.until - 18_000)
  assert.deepEqual(sent, ['say Next map: q3dm7, in 20 seconds.'])
  rotate(run, { ...due, players: 0, until: 700_000 }, tools, 690_000)
  assert.equal(sent.length, 1, 'no one to tell on an empty server')
  rotate(run, due, tools, due.until)
  assert.deepEqual(changed, ['q3dm7'])
  assert.equal(run.notes.announced, undefined)
  assert.deepEqual(logged, [])

  // A map the files lack, or a change the server refuses, is logged once and the map gets its time again.
  rotate(run, { ...due, next: 'q3dm6' }, tools, due.until - 5_000)
  assert.match(logged.at(-1) ?? '', /q3dm6 is not in the demo/)
  assert.equal(run.mapSince, due.until - 5_000)
  const refused: RunTools = {
    ...tools,
    changeMap: () => {
      throw Error('The server must be online to change maps.')
    }
  }
  rotate(run, due, refused, due.until + 1)
  assert.equal(logged.at(-1), 'The server must be online to change maps.')
  assert.equal(run.mapSince, due.until + 1)
})

test('the Rules section walks each limit through its values, in words', () => {
  assert.deepEqual(
    [formatLimit('frags', 0), formatLimit('frags', 1), formatLimit('frags', 20)],
    ['No limit', '1 frag', '20 frags']
  )
  assert.deepEqual([formatLimit('minutes', 1), formatLimit('minutes', 15)], ['1 min', '15 min'])
  assert.deepEqual([formatLimit('captures', 1), formatLimit('captures', 8)], ['1 capture', '8 captures'])
  assert.equal(stepLimit('frags', 20, 1), 25)
  assert.equal(stepLimit('frags', 20, -1), 15)
  assert.equal(stepLimit('frags', 0, -1), 0, 'no limit is the lowest')
  assert.equal(stepLimit('minutes', 60, 1), 60)
  // A value saved by hand between two steps moves to the nearest one that way.
  assert.equal(stepLimit('frags', 33, 1), 40)
  assert.equal(stepLimit('frags', 33, -1), 30)
  for (const limit of ['frags', 'minutes', 'captures'] as const) {
    const values = limitSteps[limit]
    assert.equal(values[0], 0, `${limit} can be without a limit`)
    assert.deepEqual(
      values.toSorted((a, b) => a - b),
      [...values]
    )
    for (const value of values)
      assert.deepEqual(
        validate({ ...settings(), limits: { ...defaultLimits('q3ffa'), [limit]: value } }).limits[limit],
        value
      )
    for (const { id } of quake3.modes)
      assert.ok(values.includes(defaults(id).limits[limit]), `${id}'s ${limit} is a value the section shows`)
  }
  assert.match(limitUnused('captures', 'q3ffa') ?? '', /Only Capture the Flag/)
  assert.equal(limitUnused('captures', 'q3ctf'), undefined)
  assert.equal(limitUnused('frags', 'q3ctf'), undefined)
  assert.ok(quake3.sections.includes('rules'))
  assert.ok(quake3.sections.includes('bots'))
})
