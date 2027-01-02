import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { build } from 'esbuild'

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
  assert.ok(at('amxx') < at('app') && at('app') < at('play'))
})
