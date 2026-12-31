// How Enemy Territory's files get into the game folder (src/games/et): Splash Damage's zip, the installer in it, and the
// packs and the agreement in that. The archives here are made by the tests, a few bytes each.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Readable } from 'node:stream'
import test, { type TestContext } from 'node:test'
import zlib from 'node:zlib'
import { ET_LICENCE_FILE, ET_MAIN_PACK, type KnownFile } from '../../../packages/protocol/src/etFiles.ts'
import { downloadGame, ET_ARCHIVE, type GameArchive } from '../src/games/et/download.ts'
import { checkData, dataProblem, hasGameData } from '../src/games/et/game-folder.ts'
import { ET_LICENCE } from '../src/games/et/licence.ts'
import { openEntry } from '../src/games/et/zip-entry.ts'
import { INCOMING } from '../src/games/incoming.ts'
import { tar } from '../src/main/runtime.ts'
import type { Progress } from '../src/shared/types.ts'
import { newGameFolder, temp } from './et-folders.ts'

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')
const noLog = (): void => {}
const signal = new AbortController().signal

function write(file: string, text = ''): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

type Zipped = { name: string; data: Buffer; method?: number; flags?: number }

/** A zip archive of `files`, as Splash Damage's is made: each file's own header has more after its name than the list. */
function zip(files: readonly Zipped[], comment = ''): Buffer {
  const parts: Buffer[] = []
  const list: Buffer[] = []
  let offset = 0
  for (const { name, data, method = 8, flags = 0 } of files) {
    const packed = method === 8 ? zlib.deflateRawSync(data) : data
    const shared = Buffer.alloc(26)
    shared.writeUInt16LE(20, 0)
    shared.writeUInt16LE(flags, 2)
    shared.writeUInt16LE(method, 4)
    shared.writeUInt32LE(zlib.crc32(data), 10)
    shared.writeUInt32LE(packed.length, 14)
    shared.writeUInt32LE(data.length, 18)
    shared.writeUInt16LE(name.length, 22)
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), shared, Buffer.from(name), Buffer.alloc(28, 7)])
    local.writeUInt16LE(28, 28)
    const place = Buffer.alloc(14)
    place.writeUInt32LE(offset, 10)
    list.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), shared, place, Buffer.from(name))
    parts.push(local, packed)
    offset += local.length + packed.length
  }
  const listed = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(listed.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(comment.length, 20)
  return Buffer.concat([...parts, listed, end, Buffer.from(comment)])
}

function onDisk(data: Buffer): string {
  const file = path.join(temp('zip'), 'archive.zip')
  fs.writeFileSync(file, data)
  return file
}

async function text(stream: Readable): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString()
}

const NOTE = { name: 'README FIRST ! IMPORTANT.txt', data: Buffer.from('Read this first.') }
const isRun = (name: string) => name.endsWith('.run')

test('one file comes out of a zip, stored or deflated, and past a comment at its end', async () => {
  const data = Buffer.from('all of the installer '.repeat(20_000))
  for (const method of [0, 8])
    for (const comment of ['', 'given away for free'])
      for (const files of [
        [{ name: 'a.run', data, method }, NOTE],
        [NOTE, { name: 'a.run', data, method }]
      ])
        assert.equal(await text(await openEntry(onDisk(zip(files, comment)), isRun)), data.toString())
})

test('a zip that lacks the file, has two of it, or packs it another way is refused', async () => {
  const run = (extra: Partial<Zipped> = {}): Zipped => ({ name: 'a.run', data: Buffer.from('a'), ...extra })
  const open = (...files: Zipped[]) => openEntry(onDisk(zip(files)), isRun)
  await assert.rejects(open(NOTE), /other files in it than expected/)
  await assert.rejects(open(run(), run({ name: 'b.run' })), /other files in it than expected/)
  await assert.rejects(open(run({ method: 14 })), /a\.run is packed in a way that can't be read/)
  await assert.rejects(open(run({ flags: 1 })), /a\.run is packed in a way that can't be read/)
})

test('a damaged zip is refused, and one whose contents are breaks off', async () => {
  const data = Buffer.from('all of the installer '.repeat(20_000))
  const whole = zip([{ name: 'a.run', data }])
  for (const wrong of [
    Buffer.alloc(0),
    Buffer.from('no zip at all, but longer than the record at the end of one'),
    whole.subarray(0, whole.length - 30),
    // The start is lost, so the list isn't where the record says.
    whole.subarray(10)
  ])
    await assert.rejects(openEntry(onDisk(wrong), isRun), /The zip archive is damaged/)
  const changed = Buffer.from(whole)
  changed.fill(0xff, 80, 120)
  await assert.rejects(text(await openEntry(onDisk(changed), isRun)))
})

const PACKS = { 'pak1.pk3': 'scripts', 'pak2.pk3': 'newer scripts', 'mp_bin.pk3': 'old', 'pak0.pk3': 'the maps' }
const LICENCE = 'its licence'
const known = (name: string, data: string): KnownFile => ({ name, size: data.length, sha256: sha256(data) })

/**
 * Splash Damage's zip in a few bytes: the installer beside a note, with the game's files and others in its archive.
 * `changed` are files whose contents aren't those the game is known by.
 */
function release(changed: Record<string, string> = {}): { data: Buffer; archive: GameArchive } {
  const folder = temp('installer')
  const files = {
    ...Object.fromEntries(Object.entries(PACKS).map(([name, data]) => [`etmain/${name}`, data])),
    'Docs/EULA.txt': LICENCE,
    'Docs/Help/readme.htm': 'not wanted',
    'etmain/server.cfg': 'not wanted',
    'setup.sh': 'not wanted',
    ...changed
  }
  for (const [name, data] of Object.entries(files)) write(path.join(folder, name), data)
  const packed = path.join(temp('archive'), 'files.tar.gz')
  // From ".", so the names in it start with "./", as the real one's do.
  execFileSync(tar, ['-czf', packed, '-C', folder, '.'])
  // Longer than what comes out of the zip at once.
  const script = `#!/bin/sh\necho "This part is not unpacked."\n${'# more of it\n'.repeat(5000)}exit 0\n`
  const installer = Buffer.concat([Buffer.from(script), fs.readFileSync(packed)])
  const data = zip([{ name: 'game.run', data: installer }, NOTE])
  return {
    data,
    archive: {
      url: URL,
      zip: { size: data.length, sha256: sha256(data) },
      script: script.length,
      licence: known('EULA.txt', LICENCE),
      packs: Object.entries(PACKS).map(([name, contents]) => known(name, contents))
    }
  }
}

const URL = 'https://splash.example/wet/full.zip'

/** Answers each download with `data`, or not at all without it, in pieces. Returns the addresses asked. */
function serve(t: TestContext, data?: Buffer): string[] {
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | globalThis.URL) => {
    asked.push(String(input))
    if (!data) return new Response('', { status: 503 })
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

test('the game comes out of the installer in the zip with its licence, and nothing else does', async t => {
  const { data, archive } = release()
  const asked = serve(t, data)
  const folder = path.join(temp('game'), 'et')
  const moved: string[] = []
  const rename = fs.renameSync
  t.mock.method(fs, 'renameSync', (from: string, to: string) => {
    moved.push(path.basename(to))
    rename(from, to)
  })
  const lines: string[] = []
  const progress: (Progress | null)[] = []
  await downloadGame(
    folder,
    line => lines.push(line),
    signal,
    value => progress.push(value),
    archive
  )
  assert.deepEqual(fs.readdirSync(folder), ['etmain'], 'the download is cleared away')
  const base = path.join(folder, 'etmain')
  assert.deepEqual(fs.readdirSync(base).toSorted(), ['EULA.txt', ...Object.keys(PACKS)].toSorted())
  for (const [name, contents] of Object.entries({ ...PACKS, 'EULA.txt': LICENCE }))
    assert.equal(fs.readFileSync(path.join(base, name), 'utf8'), contents)
  assert.deepEqual(moved, ['EULA.txt', 'pak1.pk3', 'pak2.pk3', 'mp_bin.pk3', 'pak0.pk3'])
  assert.deepEqual(asked, [URL])
  assert.deepEqual(progress[0], { stage: 'downloading', done: 100, total: data.length })
  assert.equal(progress.at(-1), null)
  assert.deepEqual(lines, [`Downloading Enemy Territory into ${folder} (about 1 MB).`, 'Enemy Territory downloaded.'])
})

test('a zip or a file in it that isn’t the known one is refused, and the folder stays as it was', async t => {
  const { data, archive } = release()
  const changed = Buffer.from(data)
  changed[changed.length - 1]! ^= 1
  const folder = temp('game')
  write(path.join(folder, 'etmain', 'mine.pk3'), "the host's own map")
  const refused = async (served: Buffer | undefined, why: RegExp, wanted = archive) => {
    serve(t, served)
    await assert.rejects(downloadGame(folder, noLog, signal, noLog, wanted), why)
    assert.deepEqual(fs.readdirSync(folder), ['etmain'])
    assert.deepEqual(fs.readdirSync(path.join(folder, 'etmain')), ['mine.pk3'])
  }
  await refused(undefined, /from splash\.example \(HTTP 503\)\. Try again later, or put the game's etmain folder in/)
  await refused(changed, /splash\.example \(download verification failed\)/)
  for (const [name, contents, why] of [
    ['etmain/pak1.pk3', 'SCRIPTS', /its pak1\.pk3 is another file/],
    ['etmain/pak0.pk3', 'the maps, and more', /its pak0\.pk3 is another file/],
    ['Docs/EULA.txt', 'other terms', /its EULA\.txt is another file/]
  ] as const) {
    const other = release({ [name]: contents })
    await refused(other.data, why, other.archive)
  }
  // The script's length is wrong, so what goes to tar is no archive.
  await refused(data, /Cannot download Enemy Territory/, { ...archive, script: archive.script - 1 })
})

test('a stopped download leaves nothing, and the next one starts clean', async t => {
  const { data, archive } = release()
  serve(t, data)
  const folder = temp('game')
  write(path.join(folder, INCOMING, 'game', 'etmain', 'pak0.pk3'), 'left by a container that was killed')
  const abort = new AbortController()
  const stopping = downloadGame(folder, noLog, abort.signal, () => abort.abort(), archive)
  await assert.rejects(stopping, /The download was stopped/)
  assert.deepEqual(fs.readdirSync(folder), [])
  await downloadGame(folder, noLog, signal, noLog, archive)
  assert.equal(fs.readFileSync(path.join(folder, 'etmain', 'pak0.pk3'), 'utf8'), 'the maps')
})

test('a disk without room for the zip and what is in it is told before anything is asked for', async t => {
  const asked = serve(t)
  const folder = temp('game')
  t.mock.method(fs, 'statfsSync', () => ({ bavail: 505, bsize: 1_000_000 }))
  await assert.rejects(downloadGame(folder, noLog, signal, noLog), /needs 506 MB free on the disk that holds/)
  assert.deepEqual(asked, [])
  assert.deepEqual(fs.readdirSync(folder), [])
  await assert.rejects(downloadGame('', noLog, signal, noLog), /Choose a game folder first/)
})

test("a folder is the game's with every pack in etmain, each of its own size", () => {
  const folder = temp('folder')
  const packs = Object.entries(PACKS).map(([name, contents]) => known(name, contents))
  assert.equal(
    dataProblem(folder, packs),
    'Missing etmain/pak1.pk3, etmain/pak2.pk3, etmain/mp_bin.pk3, etmain/pak0.pk3. Choose the folder that holds etmain, or download the game.'
  )
  for (const [name, contents] of Object.entries(PACKS)) write(path.join(folder, 'etmain', name), contents)
  assert.equal(dataProblem(folder, packs), null)
  write(path.join(folder, 'etmain', 'pak0.pk3'), 'the ma')
  assert.match(dataProblem(folder, packs) ?? '', /by the size: etmain\/pak0\.pk3\. The copy may have been cut short/)
  fs.rmSync(path.join(folder, 'etmain', 'pak2.pk3'))
  assert.match(dataProblem(folder, packs) ?? '', /^Missing etmain\/pak2\.pk3\./)
})

test("the real packs' sizes are what a server needs", () => {
  const folder = temp('real')
  assert.equal(hasGameData(''), false)
  assert.throws(() => checkData(''), /Choose the folder with the game files first/)
  assert.equal(hasGameData(folder), false)
  assert.throws(() => checkData(folder), /^Error: Missing etmain\/pak1\.pk3/)
  const whole = newGameFolder()
  assert.equal(hasGameData(whole), true)
  checkData(whole)
})

test('the licence a host accepts is the file that comes with the game, word for word', () => {
  assert.equal(ET_LICENCE.id, 'et-limited-use')
  const file = `${ET_LICENCE.title}\n\n${ET_LICENCE.text}\n`
  assert.equal(Buffer.byteLength(file), ET_LICENCE_FILE.size)
  assert.equal(sha256(file), ET_LICENCE_FILE.sha256)
})

test('the known archive holds every pack, the main one last', () => {
  assert.deepEqual(
    ET_ARCHIVE.packs.map(({ name }) => name),
    ['pak1.pk3', 'pak2.pk3', 'mp_bin.pk3', 'pak0.pk3']
  )
  assert.equal(ET_ARCHIVE.packs.at(-1), ET_MAIN_PACK)
  assert.equal(new globalThis.URL(ET_ARCHIVE.url).protocol, 'https:')
  for (const { sha256: hash } of [ET_ARCHIVE.zip, ET_ARCHIVE.licence, ...ET_ARCHIVE.packs])
    assert.match(hash, /^[0-9a-f]{64}$/)
})
