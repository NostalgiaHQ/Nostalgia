import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { linkGame, needsEngine, pageEnvironment } from '../scripts/dev-page.ts'
import { STAMP } from '../src/web/seed.ts'

const temp = (t: { after(done: () => void): void }): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-dev-page-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test("the development page's servers are never listed, unless a variable says so", () => {
  const home = path.join('cache', 'page')
  const env = pageEnvironment(home, { NOSTALGIA_WEB_PORT: '8090' })
  assert.equal(env.NOSTALGIA_LISTED, '0')
  assert.equal(env.NOSTALGIA_REGISTRY, '0')
  assert.equal(env.NOSTALGIA_DATA, path.join(home, 'data'))
  assert.equal(env.NOSTALGIA_ET_SEED, path.join(home, 'et-engine-v1'))
  assert.equal(env.NOSTALGIA_WEB_PORT, '8090')
  assert.equal(pageEnvironment(home, { NOSTALGIA_DATA: '/mine' }).NOSTALGIA_DATA, '/mine')
})

test('an engine is fetched when it is missing, cut short or old, and only into the page’s own folder', t => {
  const home = temp(t)
  const root = path.join(home, 'engine-v1')
  const engine = (installed: boolean, outdated: boolean) => ({ installed: () => installed, outdated: () => outdated })
  assert.equal(needsEngine(home, root, engine(false, false)), true)
  fs.mkdirSync(root)
  assert.equal(needsEngine(home, root, engine(true, false)), true, 'no stamp yet')
  fs.writeFileSync(path.join(root, STAMP), 'made')
  assert.equal(needsEngine(home, root, engine(true, false)), false)
  assert.equal(needsEngine(home, root, engine(true, true)), true)
  assert.equal(needsEngine(home, path.join(home, '..', 'my-engine'), engine(false, true)), false)
})

test('a new data folder gets the linked game files, and one that has its own keeps them', t => {
  const home = temp(t)
  const data = path.join(home, 'data')
  const files = path.join(home, 'half-life')
  assert.equal(linkGame(data, files), false, 'nothing to link')
  fs.mkdirSync(files)
  assert.equal(linkGame(data, files), true)
  assert.equal(fs.realpathSync(path.join(data, 'game')), fs.realpathSync(files))
  assert.equal(linkGame(data, home), false)
  assert.equal(fs.realpathSync(path.join(data, 'game')), fs.realpathSync(files))
})
