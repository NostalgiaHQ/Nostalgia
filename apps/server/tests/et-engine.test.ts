// Enemy Territory's engine (src/games/et/engine.ts): what of a build goes where in a server's engine folder, the pinned
// release it comes from, and the scripts that install it for the Docker image, pin it and back it up.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import {
  engineRelease,
  etEngineRelease,
  etMapsRelease,
  pinnedReleases,
  quake3EngineRelease
} from '../scripts/backup.ts'
import { pinOf, withForkPin } from '../scripts/fork-engine.ts'
import { engineDigest } from '../scripts/install-engine.ts'
import { installStamped } from '../scripts/install-et-engine.ts'
import { ET_FORK } from '../scripts/pin-et-engine.ts'
import { ET_ENGINE_PIN } from '../src/games/et/engine-pin.ts'
import {
  build as engineBuild,
  builds as engineBuilds,
  copyBuild,
  ENGINE_ENV,
  engine,
  install,
  installed,
  LIBRARY,
  modFolder,
  outdated,
  PACK,
  SERVER,
  serverFile
} from '../src/games/et/engine.ts'
import { ALL_MAPS } from '../src/games/et/maps.ts'
import { OWN_MAPS, type OwnMap } from '../src/games/et/own-maps.ts'
import type { ForkRelease } from '../src/games/pinned-engine.ts'
import { builds as cs16Builds, RELEASE_FILE, tar } from '../src/main/runtime.ts'
import { seedEngine, STAMP } from '../src/web/seed.ts'
import { temp } from './et-folders.ts'

const newRoot = () => path.join(temp('engine'), 'engine-v1')
const noLog = (): void => {}

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/** A build as the fork's CI packs it for this system, whose files all say `version`. */
function buildFolder(version = 'one'): string {
  const folder = temp('build')
  write(path.join(folder, SERVER), `server ${version}`)
  write(path.join(folder, 'legacy', LIBRARY), `library ${version}`)
  write(path.join(folder, 'legacy', `legacy_v2.86.2-nostalgia.${version}.pk3`), `pack ${version}`)
  write(path.join(folder, 'COPYING.txt'), 'GPL')
  write(path.join(folder, 'THIRD-PARTY.txt'), 'others')
  return folder
}

const contents = (root: string) => ({
  server: fs.readFileSync(serverFile(root), 'utf8'),
  library: fs.readFileSync(path.join(modFolder(root), LIBRARY), 'utf8'),
  pack: fs.readFileSync(path.join(modFolder(root), PACK), 'utf8')
})
const all = (version: string) => ({
  server: `server ${version}`,
  library: `library ${version}`,
  pack: `pack ${version}`
})

/** Runs `run` with NOSTALGIA_ET_ENGINE naming `folder`, or unset without one. */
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

const MAP = 'a map of ours'
/** A map of Nostalgia's own as a release would have it, whose pack says `text`. */
const ownMap = (text = MAP): OwnMap => ({
  map: 'siauliai',
  file: 'siauliai.pk3',
  release: 'et-test',
  size: text.length,
  sha256: createHash('sha256').update(text).digest('hex')
})
const mapFile = (root: string): string => path.join(modFolder(root), 'siauliai.pk3')

/**
 * Packs `folder` as this system's file of a release and pins it. Downloads answer with it, or with `served`, and those of
 * a map's pack with `map`.
 */
function release(t: TestContext, folder: string, served?: Buffer, map = MAP): { pin: ForkRelease; asked: string[] } {
  const file = path.join(temp('archive'), 'build.tar.gz')
  execFileSync(tar, ['-czf', file, '-C', folder, '.'])
  const data = fs.readFileSync(file)
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    asked.push(String(input))
    return new Response(String(input).endsWith('.pk3') ? map : new Uint8Array(served ?? data))
  })
  const pinned = { size: data.length, sha256: createHash('sha256').update(data).digest('hex') }
  return { pin: { release: 'engine-test', commit: '', files: { [engineBuild ?? '']: pinned } }, asked }
}

test('a build goes into the engine folder: the server beside its home, its library and pack where it looks for them', () => {
  const root = newRoot()
  assert.equal(installed(root), false)
  copyBuild(buildFolder(), root)
  assert.equal(installed(root), true)
  assert.deepEqual(contents(root), all('one'))
  assert.deepEqual(fs.readdirSync(root).toSorted(), ['COPYING.txt', 'THIRD-PARTY.txt', SERVER, 'home'].toSorted())
  assert.equal(modFolder(root), path.join(root, 'home', 'legacy'))
  if (process.platform !== 'win32') assert.ok(fs.statSync(serverFile(root)).mode & 0o100, 'it can be run')
  for (const file of [serverFile(root), path.join(modFolder(root), LIBRARY), path.join(modFolder(root), PACK)]) {
    fs.renameSync(file, file + '.gone')
    assert.equal(installed(root), false, `no server without ${path.basename(file)}`)
    fs.renameSync(file + '.gone', file)
  }
})

test('the next build takes the place of the one before, as new files, and what the server saved stays', () => {
  const root = newRoot()
  copyBuild(buildFolder('one'), root)
  write(path.join(modFolder(root), 'etconfig_server.cfg'), 'saved')
  const inUse = fs.openSync(path.join(modFolder(root), LIBRARY), 'r')
  try {
    // Windows doesn't let go of a library in use, so there the server stops first.
    if (process.platform === 'win32') fs.closeSync(inUse)
    copyBuild(buildFolder('two'), root)
    if (process.platform !== 'win32') assert.equal(fs.readFileSync(inUse, 'utf8'), 'library one')
  } finally {
    if (process.platform !== 'win32') fs.closeSync(inUse)
  }
  assert.deepEqual(contents(root), all('two'))
  assert.deepEqual(
    fs.readdirSync(modFolder(root)).toSorted(),
    ['etconfig_server.cfg', PACK, LIBRARY].toSorted(),
    'players get one pack of the engine, not one of each build'
  )
})

test('a folder that is no build is refused, and so is one with two packs', () => {
  const root = newRoot()
  assert.throws(() => copyBuild(temp('nothing'), root), /has no etlded.* with legacy\/qagame.* and one legacy\/legacy_/)
  const two = buildFolder()
  write(path.join(two, 'legacy', 'legacy_v2.86.2.pk3'), 'an older one')
  assert.throws(() => copyBuild(two, root), /and one legacy\/legacy_<version>\.pk3/)
  assert.equal(fs.existsSync(root), false)
})

test(
  'the pinned build is downloaded from the fork, checked, and installed beside what the server keeps',
  { skip: !engineBuild },
  async t => {
    const { pin, asked } = release(t, buildFolder())
    const root = newRoot()
    write(path.join(modFolder(root), 'etconfig_server.cfg'), 'kept')
    const lines: string[] = []
    await developerBuild(undefined, () => install(root, line => lines.push(line), undefined, pin, []))
    assert.equal(installed(root), true)
    assert.deepEqual(contents(root), all('one'))
    assert.equal(fs.readFileSync(path.join(modFolder(root), 'etconfig_server.cfg'), 'utf8'), 'kept')
    assert.equal(fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8'), 'engine-test\n')
    assert.deepEqual(asked, [
      `https://github.com/NostalgiaHQ/Nostalgia-etlegacy/releases/download/engine-test/${engineBuild}`
    ])
    assert.deepEqual(lines, ['Downloading and verifying ET: Legacy…', 'ET: Legacy and its game code installed.'])
    assert.deepEqual(fs.readdirSync(path.dirname(root)), ['engine-v1'], 'the download is cleared away')
    await developerBuild(undefined, () => {
      assert.equal(outdated(root, pin, []), false)
      assert.equal(outdated(root, { ...pin, release: 'engine-next' }, []), true)
    })
  }
)

test(
  'a download other than the pinned one is refused, from the backup too, and the engine stays as it was',
  { skip: !engineBuild },
  async t => {
    const { pin, asked } = release(t, buildFolder('two'), Buffer.from('another file'))
    const root = newRoot()
    copyBuild(buildFolder('one'), root)
    await developerBuild(undefined, () =>
      assert.rejects(install(root, noLog, undefined, pin, []), /download verification failed/)
    )
    assert.deepEqual(asked, [
      `https://github.com/NostalgiaHQ/Nostalgia-etlegacy/releases/download/engine-test/${engineBuild}`,
      `https://downloads.nostalgia-games-server.download/etlegacy-engine-test/${engineBuild}`
    ])
    assert.deepEqual(contents(root), all('one'))
  }
)

test(
  "Nostalgia's own map comes with the engine, and a server from before it is offered an update that brings it",
  { skip: !engineBuild },
  async t => {
    const { pin, asked } = release(t, buildFolder())
    const root = newRoot()
    await developerBuild(undefined, async () => {
      await install(root, noLog, undefined, pin, [])
      assert.equal(outdated(root, pin, [ownMap()]), true)
      asked.length = 0
      await install(root, noLog, undefined, pin, [ownMap()])
      assert.equal(asked[0], 'https://github.com/NostalgiaHQ/nostalgia-maps/releases/download/et-test/siauliai.pk3')
      assert.equal(fs.readFileSync(mapFile(root), 'utf8'), MAP)
      assert.equal(outdated(root, pin, [ownMap()]), false)

      asked.length = 0
      await install(root, noLog, undefined, pin, [ownMap()])
      assert.ok(!asked.some(url => url.endsWith('.pk3')), 'the same map is not downloaded again')
      assert.equal(outdated(root, pin, [ownMap('the next version')]), true)
      fs.rmSync(mapFile(root))
      assert.equal(outdated(root, pin, [ownMap()]), true, 'a map that is gone comes back')
    })
  }
)

test(
  'a map other than the pinned one is refused, from the backup too, and nothing of it stays',
  { skip: !engineBuild },
  async t => {
    const { pin, asked } = release(t, buildFolder(), undefined, 'another file')
    const root = newRoot()
    await developerBuild(undefined, () =>
      assert.rejects(install(root, noLog, undefined, pin, [ownMap()]), /Cannot download siauliai\.pk3/)
    )
    assert.deepEqual(asked, [
      'https://github.com/NostalgiaHQ/nostalgia-maps/releases/download/et-test/siauliai.pk3',
      'https://downloads.nostalgia-games-server.download/maps-et-test/siauliai.pk3'
    ])
    assert.equal(installed(root), false, 'so the install is offered again')
    assert.deepEqual(fs.readdirSync(modFolder(root)), [])
  }
)

test("every map of Nostalgia's own is one a server offers, and the backup holds its release", () => {
  for (const { map, file, release: tag } of OWN_MAPS) {
    assert.ok(ALL_MAPS.includes(map), map)
    assert.equal(file, `${map}.pk3`, 'the game finds a map by the name of its file')
    assert.ok(pinnedReleases().some(({ folder }) => folder === etMapsRelease(tag).folder))
  }
})

test("a developer's own build is installed from its folder, with the maps it has, and is never outdated", async () => {
  const folder = buildFolder()
  write(path.join(folder, 'legacy', 'siauliai.pk3'), MAP)
  const root = newRoot()
  await developerBuild(folder, async () => {
    await engine.install(root, noLog)
    assert.equal(engine.outdated(root), false)
  })
  assert.deepEqual(contents(root), all('one'))
  assert.equal(fs.readFileSync(mapFile(root), 'utf8'), MAP)
  assert.equal(fs.existsSync(path.join(root, RELEASE_FILE)), false, 'it is no release')
  await developerBuild(undefined, () => assert.equal(engine.outdated(root), true))
})

test(
  "the image's engine is stamped, and a newer image's takes its place in a server's engine folder",
  { skip: !engineBuild },
  async t => {
    t.mock.method(console, 'log', noLog)
    const root = newRoot()
    write(path.join(modFolder(root), 'etconfig_server.cfg'), 'kept')
    for (const version of ['one', 'two']) {
      const { pin } = release(t, buildFolder(version))
      const seed = path.join(temp('image'), 'et-engine-v1')
      await developerBuild(undefined, () => installStamped(seed, pin, [ownMap()]))
      assert.equal(fs.readFileSync(path.join(seed, STAMP), 'utf8'), engineDigest(seed) + '\n')
      assert.equal(seedEngine(seed, root), true)
      assert.equal(installed(root), true)
      assert.deepEqual(contents(root), all(version))
      assert.deepEqual(
        fs.readdirSync(modFolder(root)).toSorted(),
        ['etconfig_server.cfg', PACK, LIBRARY, 'siauliai.pk3'].toSorted(),
        'one pack of the engine, whichever image came before, and the map'
      )
      assert.equal(seedEngine(seed, root), false, 'the same engine is not copied again')
    }
  }
)

test('every system the desktop app ships for has an engine, in the pinned release', () => {
  assert.deepEqual(Object.keys(engineBuilds).toSorted(), Object.keys(cs16Builds).toSorted())
  for (const file of [...Object.values(engineBuilds), ET_FORK.web]) assert.ok(ET_ENGINE_PIN.files[file], file)
})

test("a pin names every archive of the fork's release, and needs each system's server and the browser client", () => {
  const asset = (name: string) => ({ name, size: name.length, sha256: 'c'.repeat(64) })
  const names = [...new Set(Object.values(engineBuilds)), ET_FORK.web]
  const pin = pinOf(ET_FORK, 'engine-2027-01-20', 'abc', [...names.map(asset), asset('SHA256SUMS')])
  assert.deepEqual(Object.keys(pin.files).toSorted(), names.toSorted(), 'the list of sums is no archive')
  assert.throws(
    () => pinOf(ET_FORK, 'engine-2027-01-20', 'abc', names.slice(1, -1).map(asset)),
    /engine-2027-01-20 has no etlded-linux-x64\.tar\.gz, etlegacy-web\.tar\.gz/
  )

  const file = path.join(import.meta.dirname, '../src/games', ET_FORK.game, 'engine-pin.ts')
  // On Windows git may have given the file other line ends.
  const source = fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  assert.equal(withForkPin(source, ET_FORK.constant, ET_ENGINE_PIN), source, 'the pin it has makes the file it is in')
  const moved = withForkPin(source, ET_FORK.constant, pin)
  assert.ok(moved.startsWith(source.slice(0, source.indexOf('export const ET_ENGINE_PIN'))))
  assert.match(moved, /release: 'engine-2027-01-20',\n {2}commit: 'abc'/)
  assert.match(moved, /'etlegacy-web\.tar\.gz': \{\n {6}size: 19,\n {6}sha256: 'c{64}'/)
  assert.ok(!moved.includes(ET_ENGINE_PIN.release))
  assert.throws(() => withForkPin('nothing here', ET_FORK.constant, pin), /no ET_ENGINE_PIN/)
})

test("the backup holds the pinned release, in a folder apart from the other engines' of the same date", () => {
  const tag = 'engine-2027-01-20'
  assert.deepEqual(etEngineRelease(tag), {
    repository: 'NostalgiaHQ/Nostalgia-etlegacy',
    tag,
    folder: 'etlegacy-engine-2027-01-20'
  })
  const folders = [etEngineRelease, quake3EngineRelease, engineRelease].map(release => release(tag).folder)
  assert.equal(new Set(folders).size, 3)
  assert.ok(pinnedReleases().some(({ folder }) => folder === 'etlegacy-' + ET_ENGINE_PIN.release))
})
