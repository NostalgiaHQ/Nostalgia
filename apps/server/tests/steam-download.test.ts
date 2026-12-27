// A host's own copy of a game from Steam: its tool (src/main/depot-tool.ts), its download (steam-download.ts) and what
// Quake III Arena takes from it (src/games/quake3/intake.ts). A stand-in for DepotDownloader prints what the real one
// does.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { editionIn } from '../src/games/quake3/game-folder.ts'
import { createIntake, type Released } from '../src/games/quake3/intake.ts'
import { toolArgs, toolProblem, toolReader, type ToolStep } from '../src/main/depot-tool.ts'
import { steamAccount, steamCode, written } from '../src/main/steam-download.ts'
import type { Progress, SteamState } from '../src/shared/types.ts'

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const MAIN = 'the full game, all of it'
const PATCHES = Array.from({ length: 8 }, (_, index) => [`pak${index + 1}.pk3`, `patch ${index + 1}`] as const)
const RELEASED: Released = {
  main: { name: 'pak0.pk3', size: MAIN.length, sha256: sha256(MAIN) },
  patch: PATCHES.map(([name, text]) => ({ name, size: text.length, sha256: sha256(text) })),
  installer: { file: 'none', size: 1, sha256: '', script: 0 },
  mirrors: []
}
const ALL = Object.fromEntries([['pak0.pk3', MAIN], ...PATCHES].map(([name, text]) => [`baseq3/${name}`, text]))
const PASSWORD = 'pass word"$1'

/** A code of 3 by 3 squares as the tool prints one: two characters a square, four light squares around it. */
const CODE = ['101', '010', '111']
const print = (rows: readonly string[]): string => {
  const side = rows.length + 8
  const wide = (row: string) => [...row.padStart(row.length + 4, '0').padEnd(side, '0')]
  const all = [...Array<string>(4).fill(''), ...rows, ...Array<string>(4).fill('')]
  return all
    .map(
      row =>
        wide(row)
          .map(square => (square === '1' ? '██' : '  '))
          .join('') + '\n'
    )
    .join('')
}
const ASK = 'Use the Steam Mobile App to sign in with this QR code:\n'

/**
 * An intake whose Steam tool is a Node script: `body` runs with `say`, `ask` (the next line of its input), `args`,
 * `home` and `save` (the wanted files that `files` has). Its states come in `states`.
 */
function steam(t: TestContext, body: string, files: Record<string, string> = ALL) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-steam-test-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const script = path.join(temp, 'tool.mjs')
  const seen = path.join(temp, 'seen.json')
  fs.writeFileSync(
    script,
    `
import fs from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline'
const args = process.argv.slice(2), home = process.env.HOME
fs.writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ args, home, data: process.env.XDG_DATA_HOME }))
fs.writeFileSync(path.join(home, 'account.config'), 'a sign-in')
const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]()
const ask = async () => (await lines.next()).value
const say = text => process.stdout.write(text), complain = text => process.stderr.write(text)
const wanted = fs.readFileSync(args[args.indexOf('-filelist') + 1], 'utf8').trim().split('\\n').map(line => RegExp(line.slice(6), 'i'))
const save = () => {
  const dir = args[args.indexOf('-dir') + 1]
  for (const [name, text] of Object.entries(${JSON.stringify(files)})) {
    if (!wanted.some(name_ => name_.test(name))) continue
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    fs.writeFileSync(path.join(dir, name), text)
  }
}
${body}
process.exit(process.exitCode ?? 0)
`
  )
  const folder = path.join(temp, 'quake3')
  const states: SteamState[] = []
  const progress: (Progress | null)[] = []
  const logs: string[] = []
  const waiting = new Set<() => void>()
  const made = createIntake(
    {
      folder,
      steamTool: [process.execPath, script],
      changed() {
        states.push(made.view().steam!)
        for (const look of waiting) look()
      },
      progress: value => progress.push(value)
    },
    RELEASED
  )
  t.after(() => made.close())
  /** Resolves once the state is at `step`. */
  const until = (step: SteamState['step']) =>
    new Promise<SteamState>(resolve => {
      const look = () => {
        const state = made.view().steam!
        if (state.step !== step) return
        waiting.delete(look)
        resolve(state)
      }
      waiting.add(look)
      look()
    })
  const run = () => JSON.parse(fs.readFileSync(seen, 'utf8')) as { args: string[]; home: string; data: string }
  return { made, folder, states, progress, logs, until, run, log: (line: string) => logs.push(line) }
}

test('a scanned QR code brings the full game, and nothing of the sign-in stays', async t => {
  const { made, folder, states, progress, logs, log, until, run } = steam(
    t,
    `
say('Connecting to Steam3... Done!\\nLogging in with QR code...\\n')
say(${JSON.stringify(ASK + print(CODE))})
say('\\nThe QR code has changed:\\n' + ${JSON.stringify(ASK + print(CODE.toReversed()))})
say(' Done!\\nGot 3 licenses for account!\\n')
save()
`
  )
  assert.deepEqual(made.view(), { step: 'none', busy: false, steam: { step: 'idle' } })
  made.steam!.start(log)
  assert.deepEqual(made.view().steam, { step: 'starting' })
  assert.throws(() => made.steam!.start(log), /open already/)
  await until('idle')
  assert.deepEqual(states, [
    { step: 'starting' },
    { step: 'qr', rows: CODE },
    { step: 'qr', rows: CODE.toReversed() },
    { step: 'downloading' },
    { step: 'checking' },
    { step: 'idle' }
  ])
  assert.equal(made.view().step, 'done')
  assert.equal(editionIn(folder), 'full')
  assert.deepEqual(fs.readdirSync(folder), ['baseq3'])
  assert.equal(fs.readdirSync(path.join(folder, 'baseq3')).length, 9)
  assert.equal(progress.at(-1), null)
  assert.match(logs.at(-1) ?? '', /is complete/)
  const { args, home, data } = run()
  assert.deepEqual(args.slice(0, 3), ['-qr', '-app', '2200'])
  assert.equal(home, data, 'where .NET programs keep their files')
  assert.equal(fs.existsSync(home), false)
  assert.throws(() => made.steam!.start(log), /already here/)
})

test('a password goes to the tool’s input alone, and a wrong code is asked for again', async t => {
  const { made, folder, states, logs, log, until, run } = steam(
    t,
    `
say('Enter account password for "player_1": ')
if (await ask() !== ${JSON.stringify(PASSWORD)}) { complain('Failed to authenticate with Steam: Authentication failed with result InvalidPassword.\\n'); process.exit(1) }
say("\\nLogging 'player_1' into Steam3...\\n")
for (;;) {
  complain('STEAM GUARD! Please enter the auth code sent to the email at p***@mail.example: ')
  if (await ask() === 'AB12C') break
  complain('The previous 2-factor auth code you have provided is incorrect.\\n')
}
complain('STEAM GUARD! Use the Steam Mobile App to confirm your sign in...\\n')
await new Promise(resolve => setTimeout(resolve, 50))
say('Got 3 licenses for account!\\n')
save()
`
  )
  made.steam!.start(log, steamAccount({ name: ' player_1 ', password: PASSWORD }))
  assert.throws(() => made.steam!.code('AB12C'), /isn’t asking/)
  assert.deepEqual(await until('code'), { step: 'code', from: 'email', wrong: false })
  made.steam!.code('WRONG')
  assert.deepEqual(made.view().steam, { step: 'starting' })
  assert.deepEqual(await until('code'), { step: 'code', from: 'email', wrong: true })
  made.steam!.code('AB12C')
  await until('confirm')
  await until('idle')
  assert.equal(editionIn(folder), 'full')
  const told = JSON.stringify([run().args, states, logs])
  assert.equal(told.includes('pass word'), false)
  assert.equal(JSON.stringify([states, logs]).includes('player_1'), false)
  assert.equal(run().args.includes('-no-mobile'), false)
})

test('a code given with the password answers the first question for one', async t => {
  const { made, log, until, run } = steam(
    t,
    `
await ask()
complain('STEAM GUARD! Please enter your 2-factor auth code from your authenticator app: ')
if (await ask() !== 'AB12C') process.exit(1)
say('Got 3 licenses for account!\\n')
save()
`
  )
  made.steam!.start(log, steamAccount({ name: 'player_1', password: PASSWORD, code: ' ab12c' }))
  assert.deepEqual(await until('idle'), { step: 'idle' })
  assert.equal(made.view().step, 'done')
  assert.ok(run().args.includes('-no-mobile'), 'a code in place of a yes on the phone')
})

test('files of Steam’s that aren’t id’s are left out: the patch comes from id, and a wrong main file is refused', async t => {
  const signedIn = `say('Got 3 licenses for account!\\n'); save()`
  const old = steam(t, signedIn, { ...ALL, 'baseq3/pak8.pk3': 'patch 0', 'quake3.exe': 'not wanted' })
  old.made.steam!.start(old.log)
  await old.until('idle')
  assert.deepEqual(old.made.view(), { step: 'patch', busy: false, steam: { step: 'idle' } })
  assert.equal(editionIn(old.folder), null)
  assert.equal(fs.existsSync(path.join(old.folder, 'baseq3')), false)
  assert.match(old.logs.at(-1) ?? '', /needs the free patch next/)

  const other = steam(t, signedIn, { ...ALL, 'baseq3/pak0.pk3': MAIN.toUpperCase() })
  other.made.steam!.start(other.log)
  const { problem } = (await other.until('idle')) as { problem?: string }
  assert.match(problem ?? '', /^Steam’s pak0\.pk3 isn’t the one id Software released/)
  assert.deepEqual(fs.readdirSync(other.folder), [])

  const cased = steam(
    t,
    signedIn,
    Object.fromEntries(Object.entries(ALL).map(([name, text]) => [name.toUpperCase(), text]))
  )
  cased.made.steam!.start(cased.log)
  await cased.until('idle')
  assert.equal(editionIn(cased.folder), 'full', 'names in another case')
  assert.ok(fs.readdirSync(path.join(cased.folder, 'baseq3')).includes('pak0.pk3'))
})

test('a sign-in that is stopped, or that fails, leaves nothing and can be tried again', async t => {
  const { made, folder, logs, log, until, run } = steam(
    t,
    `say(${JSON.stringify(ASK + print(CODE))}); setInterval(() => {}, 1000); await new Promise(() => {})`
  )
  made.steam!.start(log)
  await until('qr')
  await assert.rejects(made.part({ id: 'page-one', at: 0, size: MAIN.length, data: Buffer.from(MAIN) }), /from Steam/)
  await made.steam!.stop()
  assert.deepEqual(made.view().steam, { step: 'idle' })
  assert.deepEqual(fs.readdirSync(folder), [])
  assert.equal(fs.existsSync(run().home), false)
  assert.deepEqual(logs, [])

  const poor = steam(
    t,
    `say('App 2200 (Quake III Arena) is not available from this account.\\n'); process.exitCode = 1`
  )
  poor.made.steam!.start(poor.log)
  const problem = 'This Steam account doesn’t own Quake III Arena.'
  assert.deepEqual(await poor.until('idle'), { step: 'idle', problem })
  assert.deepEqual(poor.logs, [problem])
  await poor.made.steam!.stop()
  assert.deepEqual(poor.made.view().steam, { step: 'idle' }, 'the host has read it')
})

test('what the tool says went wrong is told in the host’s words, without the tool’s own', () => {
  const failed = (result: string) =>
    toolProblem(`Failed to authenticate with Steam: Authentication failed with result ${result}.`, 'the game')
  assert.equal(failed('InvalidPassword'), 'Steam didn’t accept that name and password.')
  assert.match(failed('RateLimitExceeded') ?? '', /too many tries/)
  assert.match(failed('Expired') ?? '', /ran out of time/)
  assert.equal(failed('Fail'), 'Steam refused the sign-in (Fail). Try again.')
  assert.match(toolProblem('Unable to login to Steam3: AccountLoginDeniedThrottle', 'x') ?? '', /too many tries/)
  assert.match(toolProblem('Could not connect to Steam after 10 tries', 'x') ?? '', /can’t be reached/)
  assert.equal(
    toolProblem('Depot 2201 is not available from this account.', 'It'),
    'This Steam account doesn’t own It.'
  )
  assert.equal(toolProblem("Logging 'someone' into Steam3...", 'x'), undefined)
})

test('a QR code is read whole however its text is cut', () => {
  const text = ASK + print(CODE) + 'Got 3 licenses for account!\n'
  for (const size of [1, 7, 30, text.length]) {
    const steps: ToolStep[] = []
    const read = toolReader('the game', step => steps.push(step), assert.fail)()
    for (let at = 0; at < text.length; at += size) read(text.slice(at, at + size))
    assert.deepEqual(steps, [{ step: 'qr', rows: CODE }, { step: 'downloading' }])
  }
})

test('what a page sends as an account is checked, and never repeated', () => {
  assert.deepEqual(toolArgs(1, 'list', 'dir', { name: 'me', password: 'secret' }).includes('secret'), false)
  for (const name of ['', '-qr', 'a b', 5, 'x'.repeat(65)])
    assert.throws(() => steamAccount({ name, password: 'secret' }), /^Error: Enter your Steam account name\.$/)
  for (const password of ['', 'two\nlines', 5, 'x'.repeat(129)])
    assert.throws(() => steamAccount({ name: 'me', password }), /^Error: Enter your Steam password\.$/)
  assert.equal(steamCode(' ab12c '), 'AB12C')
  for (const code of ['', 'AB12', 'AB 12', 12345]) assert.throws(() => steamCode(code), /five letters and digits/)
})

// Windows gives a file its whole size at once unless it is marked sparse, and the tool only runs in the Linux container.
const whole = process.platform === 'win32' && 'files have no holes here'
test('progress counts what is on the disk, not the size a file will have', { skip: whole }, t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'nostalgia-steam-written-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  const size = 8 * 1024 * 1024
  const file = fs.openSync(path.join(folder, 'BIG.bin'), 'w')
  fs.ftruncateSync(file, size)
  const wanted = [{ name: 'big.bin', size }]
  assert.ok(written(folder, wanted) < size / 10)
  // Whole, and not half: macOS gives a small file with a hole its whole size as soon as something is written.
  fs.writeSync(file, Buffer.alloc(size, 1), 0, size, 0)
  fs.fsyncSync(file)
  fs.closeSync(file)
  assert.equal(written(folder, wanted), size)
  assert.equal(written(path.join(folder, 'none'), wanted), 0)
})
