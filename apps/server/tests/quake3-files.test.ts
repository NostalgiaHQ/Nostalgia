// How Quake III Arena's files get into the game folder (src/games/quake3): the free demo from id Software's installer.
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
import { ID_LICENCE } from '../src/games/quake3/licence.ts'
import { tar } from '../src/main/runtime.ts'
import { requireLicence } from '../src/shared/games.ts'
import type { Progress } from '../src/shared/types.ts'

const temp = (name: string) => fs.mkdtempSync(path.join(os.tmpdir(), `frag16-quake3-files-${name}-`))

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
