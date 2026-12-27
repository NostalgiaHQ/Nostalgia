// SteamRE's DepotDownloader, which the Docker image ships beside SteamCMD: it signs in to Steam with a QR code, which
// SteamCMD can't, and downloads chosen files of a game the account owns. It is a program for a terminal, so this reads
// what it prints and answers what it asks. Nothing it prints is logged: a line may name the account.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** What is wanted from Steam: files of an app, by their paths in it, with `/`. `name` is the game's, for errors. */
export type SteamFiles = { app: number; name: string; files: readonly { name: string; size: number }[] }

/** An account's name and password, with its Steam Guard code where the host already has one. */
export type SteamAccount = { name: string; password: string; code?: string }

/** Where a run is. `rows` are a QR code's, top to bottom, `1` for a dark square. */
export type ToolStep =
  | { step: 'qr'; rows: string[] }
  | { step: 'code'; from: 'app' | 'email'; wrong: boolean }
  | { step: 'confirm' }
  | { step: 'downloading' }

/** The light squares around the code as the tool prints it. A page draws its own. */
const QUIET = 4
const DARK = '██'

/** Prompts end without a line break. The tool then waits for a line on its standard input. */
const APP_CODE = /2.factor auth code from your authenticator app: $/
const EMAIL_CODE = /(?:auth|authentication) code sent to .+: $/

const RESULTS: readonly [RegExp, string][] = [
  [/InvalidPassword|IllegalPassword|AccountNotFound/, 'Steam didn’t accept that name and password.'],
  [/RateLimit|Throttle/, 'Steam has seen too many tries. Wait a while before the next one.'],
  [/Expired|Timeout|FileNotFound/, 'The sign-in ran out of time. Try again.'],
  [/AccessDenied|Declined/, 'The sign-in was refused on the phone.']
]

/** What a line of the tool's says went wrong, in the host's words, or undefined for any other line. */
export function toolProblem(line: string, game: string): string | undefined {
  if (/^(?:App|Depot) \d+ .*is not available from this account/.test(line))
    return `This Steam account doesn’t own ${game}.`
  if (line.startsWith('Could not connect to Steam after'))
    return 'Steam can’t be reached. Check this machine’s internet connection.'
  if (/^Failed to (?:allocate|resize) file/.test(line))
    return 'There is no room for the files, or no right to write them.'
  const refused = /^(?:Failed to authenticate with Steam|Unable to login to Steam3): (.*)/.exec(line)?.[1]
  if (refused === undefined) return undefined
  const known = RESULTS.find(([result]) => result.test(refused))
  // Only the result's name: the rest of a message is the tool's own.
  return (
    known?.[1] ?? `Steam refused the sign-in (${/result (\w+)/.exec(refused)?.[1] ?? 'no reason given'}). Try again.`
  )
}

/** The squares of a printed QR code without the light ones around it, or undefined while lines are missing. */
function squares(lines: readonly string[]): string[] | undefined {
  const width = (lines[0]?.length ?? 0) / 2
  if (!width || lines.length < width) return undefined
  return lines.slice(QUIET, width - QUIET).map(line =>
    (line.match(/../g) ?? [])
      .map(square => (square === DARK ? '1' : '0'))
      .join('')
      .slice(QUIET, -QUIET)
  )
}

/** Reads what the tool prints: its steps go to `on`, and what went wrong to `problem`. */
export function toolReader(game: string, on: (step: ToolStep) => void, problem: (text: string) => void) {
  let code: string[] | undefined
  let wrong = false

  function line(text: string): void {
    if (code) {
      // The light squares are spaces, so an empty-looking line counts.
      if (/^[ █]+$/.test(text) && text.length % 2 === 0) {
        code.push(text)
        const rows = squares(code)
        if (!rows) return
        on({ step: 'qr', rows })
      }
      code = undefined
      return
    }
    if (text.endsWith('sign in with this QR code:')) code = []
    else if (/auth code you have provided is incorrect/.test(text)) wrong = true
    else if (/Steam Mobile App to confirm your sign in/.test(text)) on({ step: 'confirm' })
    else if (/^Got \d+ licenses for account/.test(text)) on({ step: 'downloading' })
    else {
      const said = toolProblem(text, game)
      if (said) problem(said)
    }
  }

  /** A stream's own reader: lines go on as they end, and a prompt as soon as it is whole. */
  return () => {
    let rest = ''
    return (chunk: string): void => {
      const lines = (rest + chunk).split(/\r?\n/)
      rest = lines.pop() ?? ''
      for (const text of lines) line(text)
      const from = APP_CODE.test(rest) ? 'app' : EMAIL_CODE.test(rest) ? 'email' : undefined
      if (!from) return
      rest = ''
      on({ step: 'code', from, wrong })
      wrong = false
    }
  }
}

export type ToolRun = {
  /** Resolves when the tool has ended well, and throws what went wrong. */
  done: Promise<void>
  /** Answers the question for a Steam Guard code. */
  code(text: string): void
}

/** How long a tool that was told to stop has for it, in milliseconds. */
const STOPPING = 5000

/**
 * A folder for one run that is gone after it: the tool keeps its sign-in there. In memory where the system has such a
 * place, so that no disk ever holds it.
 */
function privateFolder(): string {
  for (const base of ['/dev/shm', os.tmpdir()]) {
    try {
      return fs.mkdtempSync(path.join(base, 'nostalgia-steam-'))
    } catch {
      // Not on this system, or not writable.
    }
  }
  throw Error('There is no temporary folder to sign in to Steam from.')
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)

/** The tool's arguments. A password is never among them: any program on the machine can read those. */
export function toolArgs(app: number, list: string, target: string, account?: SteamAccount): string[] {
  const who = account ? ['-username', account.name, ...(account.code ? ['-no-mobile'] : [])] : ['-qr']
  return [...who, '-app', String(app), '-os', 'windows', '-filelist', list, '-dir', target]
}

/** Downloads `wanted` into the folder `target`, after a sign-in with a QR code or with `account`. */
export function runDepotTool(
  command: readonly string[],
  wanted: SteamFiles,
  target: string,
  account: SteamAccount | undefined,
  signal: AbortSignal,
  on: (step: ToolStep) => void
): ToolRun {
  const [file, ...prefix] = command
  if (!file) throw Error('No Steam tool to run.')
  const home = privateFolder()
  const list = path.join(home, 'files.txt')
  fs.writeFileSync(list, wanted.files.map(({ name }) => `regex:^${escaped(name)}$`).join('\n') + '\n')
  const child = spawn(file, [...prefix, ...toolArgs(wanted.app, list, target, account)], {
    cwd: home,
    // Where .NET programs keep their files, whichever of these the host has set.
    env: { ...process.env, HOME: home, XDG_DATA_HOME: home, TMPDIR: home, LANG: 'C.UTF-8' },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  })
  // A tool that ended takes no more answers. Its end says why.
  child.stdin.on('error', () => {})
  const answer = (text: string) => void child.stdin.write(text + '\n')
  if (account) answer(account.password)

  let problem: string | undefined
  let given = account?.code
  const stream = toolReader(
    wanted.name,
    step => {
      if (step.step === 'code' && given) {
        answer(given)
        given = undefined
      } else on(step)
    },
    text => (problem ??= text)
  )
  for (const output of [child.stdout, child.stderr]) output.setEncoding('utf8').on('data', stream())

  const done = new Promise<void>((resolve, reject) => {
    let killing: NodeJS.Timeout | undefined
    const stop = () => {
      child.kill()
      killing = setTimeout(() => child.kill('SIGKILL'), STOPPING)
    }
    if (signal.aborted) stop()
    signal.addEventListener('abort', stop, { once: true })
    const end = (error?: Error) => {
      signal.removeEventListener('abort', stop)
      clearTimeout(killing)
      fs.rmSync(home, { recursive: true, force: true })
      if (error) reject(error)
      else resolve()
    }
    child.once('error', error => end(Error(`The Steam tool didn’t start. ${error.message}`)))
    child.once('close', status => {
      if (signal.aborted) end(Error('The download from Steam was stopped.'))
      else if (status || problem) end(Error(problem ?? 'The download from Steam ended early. Try again.'))
      else end()
    })
  })
  return { done, code: answer }
}
