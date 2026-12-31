// The engine of a game that has one of its own (src/games/pinned-engine.ts), for a game with other names and files than
// Quake III Arena, whose engine is in quake3.test.ts.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { type EngineSource, pinnedEngine } from '../src/games/pinned-engine.ts'
import { RELEASE_FILE, tar } from '../src/main/runtime.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-pinned-${name}-`))
const system = process.platform + '-' + process.arch
const ENV = 'NOSTALGIA_TEST_CASTLE_ENGINE'

/** An engine that is one file, its release packed for this system, and the addresses asked for it. */
function castle(t: TestContext, changes: Partial<EngineSource> = {}) {
  const folder = temp('build')
  fs.writeFileSync(path.join(folder, 'castled'), 'server')
  const archive = path.join(temp('archive'), 'castle.tar.gz')
  execFileSync(tar, ['-czf', archive, '-C', folder, 'castled'])
  const data = fs.readFileSync(archive)
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    asked.push(String(input))
    // GitHub is down, so the backup is asked too.
    return asked.length === 1 ? new Response('', { status: 503 }) : new Response(new Uint8Array(data))
  })
  const made = pinnedEngine({
    name: 'castled',
    game: 'Castle',
    pin: {
      release: 'engine-1',
      files: { 'castle.tar.gz': { size: data.length, sha256: createHash('sha256').update(data).digest('hex') } }
    },
    builds: { [system]: 'castle.tar.gz' },
    releases: 'https://example.com/releases',
    backupFolder: release => `castle-${release}`,
    env: ENV,
    installed: root => fs.existsSync(path.join(root, 'castled')),
    copy(from, root) {
      fs.mkdirSync(root, { recursive: true })
      fs.copyFileSync(path.join(from, 'castled'), path.join(root, 'castled'))
    },
    ...changes
  })
  return { ...made, folder, asked, root: path.join(temp('engine'), 'engine-v1') }
}

test("a game's engine comes from its own releases, or its own folder in the backup, and names its release", async t => {
  const { engine, outdated, asked, root } = castle(t)
  const lines: string[] = []
  assert.equal(engine.installed(root), false)
  await engine.install(root, line => lines.push(line))
  assert.deepEqual(asked, [
    'https://example.com/releases/engine-1/castle.tar.gz',
    'https://downloads.nostalgia-games-server.download/castle-engine-1/castle.tar.gz'
  ])
  assert.deepEqual(lines, ['Downloading and verifying castled…', 'castled and its game code installed.'])
  assert.equal(engine.installed(root), true)
  assert.equal(fs.readFileSync(path.join(root, RELEASE_FILE), 'utf8'), 'engine-1\n')
  assert.equal(engine.outdated(root), false)
  assert.equal(outdated(root, { release: 'engine-2', files: {} }), true)
})

test('a system the game has no engine for is told so', async t => {
  const { engine, asked, root } = castle(t, { builds: {} })
  await assert.rejects(
    engine.install(root, () => {}),
    /^Error: Nostalgia Server has no Castle engine for this system\.$/
  )
  assert.deepEqual(asked, [])
  assert.deepEqual(fs.readdirSync(path.dirname(root)), [], 'nothing is left behind')
})

test("each game has a variable of its own that names a developer's build", async t => {
  const { engine, asked, folder, root } = castle(t)
  t.after(() => delete process.env[ENV])
  process.env[ENV] = folder
  await engine.install(root, () => {})
  assert.deepEqual(asked, [])
  assert.equal(engine.installed(root), true)
  assert.equal(engine.outdated(root), false, 'it is the developer’s own choice')
  delete process.env[ENV]
  assert.equal(engine.outdated(root), true, 'it names no release')
})
