// How Quake III Arena's files get into the game folder (src/games/quake3): the free demo from id Software's installer,
// and the full game from the host's own copy with id's free patch.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { downloadDemo, LICENCE_FILE } from '../src/games/quake3/demo.ts'
import { quake3Driver } from '../src/games/quake3/driver.ts'
import { editionIn } from '../src/games/quake3/game-folder.ts'
import { INCOMING, writeProblem } from '../src/games/quake3/incoming.ts'
import type { Installer } from '../src/games/quake3/installers.ts'
import { createIntake, type Released } from '../src/games/quake3/intake.ts'
import { ID_LICENCE } from '../src/games/quake3/licence.ts'
import { tar } from '../src/main/runtime.ts'
import { requireLicence } from '../src/shared/games.ts'
import type { Progress } from '../src/shared/types.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `nostalgia-quake3-files-${name}-`))

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

/** An installer as id made them: a script, with a .tar.gz of `files` right behind it. */
function installer(files: Record<string, string>): { data: Buffer; installer: Installer } {
  const folder = temp('installer')
  for (const [name, text] of Object.entries(files)) write(path.join(folder, name), text)
  const archive = path.join(temp('archive'), 'files.tar.gz')
  execFileSync(tar, ['-czf', archive, '-C', folder, ...Object.keys(files)])
  const script = '#!/bin/sh\necho "This part is not unpacked."\nexit 0\n'
  const data = Buffer.concat([Buffer.from(script), fs.readFileSync(archive)])
  const sha256 = createHash('sha256').update(data).digest('hex')
  return { data, installer: { file: 'demo.sh', size: data.length, sha256, script: script.length } }
}

/** Answers downloads by address, in pieces of 100 bytes, and notes what was asked. Other addresses are not found. */
function serve(t: TestContext, files: Record<string, Buffer>): string[] {
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const url = String(input)
    asked.push(url)
    const data = files[url]
    if (!data) return new Response('', { status: 404 })
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          for (let at = 0; at < data.length; at += 100) controller.enqueue(new Uint8Array(data.subarray(at, at + 100)))
          controller.close()
        }
      })
    )
  })
  return asked
}

const DEMO = { 'demoq3/pak0.pk3': 'the demo', 'Help/Q3A_EULA.txt': 'its licence', README: 'not wanted' }
const MIRRORS = ['https://first.example/quake3', 'https://second.example/quake3']
const noLog = (): void => {}
const signal = new AbortController().signal

test('the demo comes out of id’s installer with its licence, and nothing else does', async t => {
  const { data, installer: demo } = installer(DEMO)
  const asked = serve(t, { [`${MIRRORS[0]}/demo.sh`]: data })
  const folder = path.join(temp('game'), 'quake3')
  const progress: (Progress | null)[] = []
  await downloadDemo(folder, noLog, signal, value => progress.push(value), demo, MIRRORS)
  assert.equal(editionIn(folder), 'demo')
  assert.equal(fs.readFileSync(path.join(folder, 'demoq3', 'pak0.pk3'), 'utf8'), 'the demo')
  assert.equal(fs.readFileSync(path.join(folder, 'demoq3', LICENCE_FILE), 'utf8'), 'its licence')
  assert.deepEqual(fs.readdirSync(folder), ['demoq3'], 'the download is cleared away')
  assert.deepEqual(asked, [`${MIRRORS[0]}/demo.sh`])
  assert.deepEqual(progress[0], { stage: 'downloading', done: 100, total: data.length })
  assert.equal(progress.at(-1), null)
})

test('an installer that isn’t the known one is refused, and the next copy of it is tried', async t => {
  const { data, installer: demo } = installer(DEMO)
  const changed = Buffer.from(data)
  changed[changed.length - 1]! ^= 1
  const files = { [`${MIRRORS[0]}/demo.sh`]: changed, [`${MIRRORS[1]}/demo.sh`]: data }
  const asked = serve(t, files)
  const folder = temp('game')
  await downloadDemo(folder, noLog, signal, noLog, demo, MIRRORS)
  assert.equal(asked.length, 2)
  assert.equal(editionIn(folder), 'demo')

  const nowhere = temp('game')
  files[`${MIRRORS[1]}/demo.sh`] = Buffer.concat([data, Buffer.from('more')])
  await assert.rejects(
    downloadDemo(nowhere, noLog, signal, noLog, demo, [...MIRRORS, 'https://third.example']),
    /first\.example: download verification failed; second\.example: download verification failed; third\.example: HTTP 404/
  )
  assert.deepEqual(fs.readdirSync(nowhere), [], 'nothing is left behind')
})

test('a stopped download leaves nothing, and the next one starts clean', async t => {
  const { data, installer: demo } = installer(DEMO)
  serve(t, { [`${MIRRORS[0]}/demo.sh`]: data })
  const folder = temp('game')
  write(path.join(folder, INCOMING, 'demo', 'demoq3', 'pak0.pk3'), 'left by a container that was killed')
  const abort = new AbortController()
  const stopping = downloadDemo(folder, noLog, abort.signal, () => abort.abort(), demo, MIRRORS)
  await assert.rejects(stopping, /The download was stopped/)
  assert.deepEqual(fs.readdirSync(folder), [])
  await downloadDemo(folder, noLog, signal, noLog, demo, MIRRORS)
  assert.equal(fs.readFileSync(path.join(folder, 'demoq3', 'pak0.pk3'), 'utf8'), 'the demo')
})

test('a folder that can’t be written to is named, with what to do', () => {
  for (const code of ['EROFS', 'EACCES', 'EPERM'])
    assert.match(
      writeProblem('/data/quake3', Object.assign(Error('no'), { code })).message,
      /can't write to \/data\/quake3/
    )
  assert.match(writeProblem('/data/quake3', Object.assign(Error('no'), { code: 'ENOSPC' })).message, /is full/)
  assert.equal(writeProblem('/data/quake3', Error('another')).message, 'another')
})

test('every host can download the demo, once it accepts id’s licence', () => {
  assert.equal(quake3Driver.canDownload(), true, 'without SteamCMD too')
  for (const accepted of [undefined, '', 'yes', true])
    assert.throws(() => requireLicence('quake3', accepted), /Accept the licence/)
  requireLicence('quake3', ID_LICENCE.id)
  requireLicence('cs16', undefined)
  // The words are id's: its first and last ones, and the section on passing copies on.
  assert.match(ID_LICENCE.text, /^This Limited Use Software License Agreement/)
  assert.match(ID_LICENCE.text, /So long as this Agreement accompanies each copy you make of the Software/)
  assert.match(ID_LICENCE.text, /RELATING TO THE SUBJECT MATTER OF THIS AGREEMENT\.$/)
})

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const MAIN = 'the full game, all of it'
const PATCHES = Array.from({ length: 8 }, (_, index) => [`pak${index + 1}.pk3`, `patch ${index + 1}`] as const)

/** An intake into `folder` of a full game of a few bytes, whose patch is served at the first mirror. */
function intake(
  t: TestContext,
  folder = path.join(temp('game'), 'quake3'),
  patches: readonly (readonly [string, string])[] = PATCHES
) {
  const { data, installer: patch } = installer({
    'Q3A_EULA.txt': 'its licence',
    ...Object.fromEntries(patches.map(([name, text]) => [`baseq3/${name}`, text]))
  })
  const asked = serve(t, { [`${MIRRORS[0]}/demo.sh`]: data })
  const released: Released = {
    main: { name: 'pak0.pk3', size: MAIN.length, sha256: sha256(MAIN) },
    patch: PATCHES.map(([name, text]) => ({ name, size: text.length, sha256: sha256(text) })),
    installer: patch,
    mirrors: MIRRORS
  }
  let changes = 0
  const made = createIntake({ folder, changed: () => changes++, progress: noLog }, released)
  t.after(() => made.close())
  const part = (id: string, at: number, text: string, size = MAIN.length) =>
    made.part({ id, at, size, data: Buffer.from(text) })
  return { made, folder, part, asked, changes: () => changes, base: path.join(folder, 'baseq3') }
}

test('the main file comes in parts, waits for the patch, and goes to its place last', async t => {
  const { made, folder, part, base, changes } = intake(t)
  write(path.join(folder, 'demoq3', 'pak0.pk3'), 'the demo')
  assert.deepEqual(made.view(), { step: 'none', busy: false })
  await assert.rejects(made.finish(noLog), /Add pak0\.pk3 first/)
  assert.deepEqual(await part('page-one', 0, MAIN.slice(0, 10)), { received: 10 })
  assert.deepEqual(await part('page-one', 0, MAIN.slice(0, 10)), { received: 10 }, 'sent twice, taken once')
  assert.deepEqual(await part('page-one', 20, MAIN.slice(20)), { received: 10 }, 'the page goes on from what is here')
  assert.equal(editionIn(folder), 'demo')
  assert.deepEqual(await part('page-one', 10, MAIN.slice(10)), { received: MAIN.length })
  assert.deepEqual(await part('page-one', 10, MAIN.slice(10)), { received: MAIN.length }, 'the last answer was lost')
  assert.deepEqual(made.view(), { step: 'patch', busy: false })
  assert.equal(changes(), 1)
  assert.equal(fs.existsSync(base), false, 'nothing of it is where a server looks')
  await assert.rejects(part('page-two', 0, MAIN), /already here/)

  const lines: string[] = []
  const finishing = made.finish(line => lines.push(line))
  assert.deepEqual(made.view(), { step: 'patch', busy: true })
  await Promise.all([finishing, made.finish(noLog)])
  assert.deepEqual(made.view(), { step: 'done', busy: false })
  assert.equal(editionIn(folder), 'full')
  assert.equal(fs.readFileSync(path.join(base, 'pak0.pk3'), 'utf8'), MAIN)
  assert.equal(fs.readFileSync(path.join(base, 'pak8.pk3'), 'utf8'), 'patch 8')
  assert.equal(fs.readFileSync(path.join(base, LICENCE_FILE), 'utf8'), 'its licence')
  assert.deepEqual(fs.readdirSync(folder).toSorted(), ['baseq3', 'demoq3'])
  assert.match(lines.at(-1) ?? '', /is complete/)
})

test('a copy that already has the patch is complete with its main file', async t => {
  const { made, folder, part, asked } = intake(t)
  for (const [name, text] of PATCHES) write(path.join(folder, 'baseq3', name), text)
  await part('page-one', 0, MAIN)
  assert.equal(made.view().step, 'done')
  assert.equal(editionIn(folder), 'full')
  assert.deepEqual(asked, [])
})

test('a CD’s copy in a mounted folder needs the patch alone', async t => {
  const { made, folder, base } = intake(t)
  write(path.join(base, 'pak0.pk3'), 'mounted')
  assert.equal(made.view().step, 'patch')
  await made.finish(noLog)
  assert.equal(editionIn(folder), 'full')
  assert.equal(fs.readFileSync(path.join(base, 'pak0.pk3'), 'utf8'), 'mounted')
})

test('a wrong file is refused by its size at once, or by its contents, and leaves nothing', async t => {
  const { made, folder, part } = intake(t)
  await assert.rejects(part('page-one', 0, 'short', 5), /That isn’t the full game’s pak0\.pk3\. It is 0\.0 MB/)
  assert.equal(fs.existsSync(folder), false)
  await assert.rejects(part('page-one', 0, 'X'.repeat(MAIN.length)), /right size, but not the right contents/)
  await assert.rejects(part('page-two', 0, MAIN + '!'), /larger than the page said/)
  await made.cancel('page-two')
  assert.deepEqual(fs.readdirSync(folder), [])
  assert.deepEqual(made.view(), { step: 'none', busy: false })
  await part('page-two', 0, MAIN)
  assert.equal(made.view().step, 'patch', 'the right one is taken after that')
})

test('one page uploads at a time: the last to start, until it stops', async t => {
  const { made, folder, part } = intake(t)
  await part('page-one', 0, MAIN.slice(0, 5))
  await part('page-two', 0, MAIN.slice(0, 8))
  await assert.rejects(part('page-one', 5, MAIN.slice(5)), /another page started one/)
  await made.cancel('page-one')
  assert.deepEqual(await part('page-two', 8, MAIN.slice(8, 9)), { received: 9 }, 'only its own page stops it')
  await made.cancel('page-two')
  await assert.rejects(part('page-two', 9, MAIN.slice(9)), /was stopped/)
  assert.deepEqual(fs.readdirSync(folder), [])
})

test('a restarted container keeps a checked main file, and clears away parts', async t => {
  const first = intake(t)
  await first.part('page-one', 0, MAIN.slice(0, 5))
  const again = intake(t, first.folder)
  assert.deepEqual(fs.readdirSync(first.folder), [])
  await again.part('page-two', 0, MAIN)
  assert.equal(intake(t, first.folder).made.view().step, 'patch')
})

test('a patch with another file in it is refused, and the main file stays for another try', async t => {
  const changed = PATCHES.map(([name, text]) => [name, name === 'pak3.pk3' ? 'changed' : text] as const)
  const { made, folder, part } = intake(t, undefined, changed)
  await part('page-one', 0, MAIN)
  await assert.rejects(made.finish(noLog), /pak3\.pk3 is another file/)
  assert.deepEqual(made.view(), { step: 'patch', busy: false })
  assert.equal(fs.existsSync(path.join(folder, 'baseq3')), false)
})
