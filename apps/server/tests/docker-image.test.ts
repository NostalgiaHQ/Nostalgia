import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { build } from 'esbuild'
import { PARTS, partOf, splitBuild } from '../scripts/image-parts.ts'

const APP = path.join(import.meta.dirname, '..')

// These steps run a script before the image has the shared packages, so each copies the shared files its script imports.
test('each early step of the image copies the shared code its script imports', async () => {
  const stages = fs.readFileSync(path.join(APP, 'Dockerfile'), 'utf8').split(/^(?=FROM )/m)
  const steps = stages.flatMap(stage => {
    const script = /^RUN node (scripts\/\S+\.ts)/m.exec(stage)?.[1]
    return script ? [{ stage, script }] : []
  })
  assert.deepEqual(steps.map(({ script }) => script).sort(), [
    'scripts/fetch-maps.ts',
    'scripts/install-engine.ts',
    'scripts/install-et-engine.ts',
    'scripts/install-openarena-engine.ts',
    'scripts/install-quake3-engine.ts'
  ])
  for (const { stage, script } of steps) {
    const { metafile } = await build({
      absWorkingDir: APP,
      entryPoints: [script],
      bundle: true,
      platform: 'node',
      format: 'esm',
      packages: 'external',
      write: false,
      metafile: true,
      logLevel: 'silent'
    })
    const shared = Object.keys(metafile.inputs)
      .filter(file => file.startsWith('../../'))
      .map(file => file.slice('../../'.length))
    const copied = [...stage.replaceAll('\\\n', '').matchAll(/^COPY (packages\/.+) \S+$/gm)].flatMap(([, from]) =>
      from!.split(' ')
    )
    assert.deepEqual(
      shared.filter(file => !copied.includes(file)),
      [],
      script
    )
  }
})

// A plain COPY makes a new layer whenever one before it changed: an update of the app alone then sent the map pack again.
test('each copy into the image is a layer of its own, with what changes least first', () => {
  const last = fs
    .readFileSync(path.join(APP, 'Dockerfile'), 'utf8')
    .split(/^(?=FROM )/m)
    .at(-1)!
  const copies = last.split('\n').filter(line => line.startsWith('COPY '))
  assert.deepEqual(
    copies.filter(line => !line.startsWith('COPY --link ')),
    []
  )
  const order = copies.map(line => / --from=(\S+)/.exec(line)?.[1]).filter(from => from !== undefined)
  const at = (stage: string) => order.indexOf(stage)
  assert.ok(at('steamcmd') < at('maps') && at('maps') < at('engine') && at('engine') < at('amxx'))
  assert.ok(at('amxx') < at('app') && at('amxx') < at('play'))
  const parts = copies.flatMap(line => / --from=(?:app \/parts|play )\/(\S+) /.exec(line)?.[1] ?? [])
  assert.deepEqual([...new Set(parts)], PARTS)
  assert.deepEqual(
    parts.filter(part => part === 'code'),
    parts.slice(-2)
  )
})

test('what an update of the code leaves alone is in parts of its own', () => {
  for (const [file, part] of [
    ['web.cjs', 'code'],
    ['web/docker.js.gz', 'code'],
    ['direct/base-files.txt', 'code'],
    ['et/play.js', 'code'],
    ['quake3/ioquake3.wasm.gz', 'engines'],
    ['et/etjs.js', 'engines'],
    ['client/extras.pk3', 'engines'],
    ['dod/cl_dlls/client.wasm', 'engines'],
    ['direct/skies/gfx/env/desertbk.tga', 'skies'],
    ['page/maps/de_dust2.backdrop.jpg', 'maps'],
    ['web/art/classic.webp', 'pictures'],
    ['page/rs-HP76C2NL.svg.gz', 'pictures'],
    ['page/play.js.map', null]
  ] as const)
    assert.equal(partOf(file), part, file)
})

test('a build is split with every file under its own path, without the source maps', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const from = path.join(dir, 'build')
  for (const file of ['web.cjs', 'web.cjs.map', 'web/art/classic.webp', 'direct/skies/gfx/env/a.tga']) {
    fs.mkdirSync(path.dirname(path.join(from, file)), { recursive: true })
    fs.writeFileSync(path.join(from, file), file)
  }
  splitBuild(from, path.join(dir, 'parts'))
  const files = fs
    .readdirSync(path.join(dir, 'parts'), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  assert.deepEqual(files.sort(), [
    'parts/code/web.cjs',
    'parts/pictures/web/art/classic.webp',
    'parts/skies/direct/skies/gfx/env/a.tga'
  ])
})
