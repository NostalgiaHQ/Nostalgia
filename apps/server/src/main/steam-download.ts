// A host's own copy of a game on its way from Steam: the sign-in, which any of the container's pages can follow, then
// the download. A game's driver says which files it wants and takes them in; depot-tool.ts does the work.
import fs from 'node:fs'
import path from 'node:path'
import type { Log } from '../games/driver.ts'
import type { Progress, SteamState } from '../shared/types.ts'
import { runDepotTool, type SteamAccount, type SteamFiles, type ToolRun, type ToolStep } from './depot-tool.ts'

/** A sign-in nobody finishes is dropped after this long, in milliseconds. */
const PATIENCE = 10 * 60_000
/** How often the files are looked at for their progress, in milliseconds. */
const LOOK_EVERY = 500

export type SteamDownloadOptions = {
  /** The tool's program, after any interpreter. */
  command: readonly string[]
  wanted: SteamFiles
  /** Makes the empty folder the files come into, and clears it away. */
  open(): string
  close(): void
  /** Throws why the files can't be taken in now. */
  ready(): void
  /** Takes the files in from `folder`: their paths in it, by their names in lower case. */
  take(folder: string, files: ReadonlyMap<string, string>, log: Log): Promise<void>
  /** The state changed. */
  changed(): void
  progress(value: Progress | null): void
  patience?: number
}

/** The files under `folder` by their paths, in lower case and with `/`: Steam's names may differ in case. */
export function filesIn(folder: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const entry of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const name = path.relative(folder, path.join(entry.parentPath, entry.name))
    found.set(name.split(path.sep).join('/').toLowerCase(), name)
  }
  return found
}

/**
 * How many bytes of the wanted files are on the disk. The tool gives each file its whole size at once and fills it in
 * as the parts come, and says nothing until a file is whole, so what counts is the blocks the disk has given it.
 */
export function written(folder: string, wanted: SteamFiles['files']): number {
  let files: Map<string, string>
  try {
    files = filesIn(folder)
  } catch {
    // The tool renames and removes files of its own while this looks.
    return 0
  }
  return wanted.reduce((sum, { name, size }) => {
    const file = files.get(name.toLowerCase())
    const stat = file && fs.statSync(path.join(folder, file), { throwIfNoEntry: false })
    return sum + (stat ? Math.min(size, stat.blocks * 512) : 0)
  }, 0)
}

/** Checks what a page sent as an account, without ever repeating it. */
export function steamAccount(input: unknown): SteamAccount {
  const { name, password, code } = (input ?? {}) as Partial<Record<keyof SteamAccount, unknown>>
  if (typeof name !== 'string' || !/^\w[\w.@+-]{0,63}$/.test(name.trim())) throw Error('Enter your Steam account name.')
  if (typeof password !== 'string' || !password || password.length > 128 || /\p{Cc}/u.test(password))
    throw Error('Enter your Steam password.')
  return { name: name.trim(), password, ...(code ? { code: steamCode(code) } : {}) }
}

/** Checks a Steam Guard code: five letters and digits. */
export function steamCode(input: unknown): string {
  const code = typeof input === 'string' ? input.trim().toUpperCase() : ''
  if (!/^[A-Z0-9]{5}$/.test(code)) throw Error('A Steam Guard code has five letters and digits.')
  return code
}

export function createSteamDownload(options: SteamDownloadOptions) {
  const { command, wanted, changed, progress, patience = PATIENCE } = options
  let state: SteamState = { step: 'idle' }
  let run: { abort: AbortController; tool?: ToolRun; ended: Promise<void> } | undefined

  function set(next: SteamState): void {
    state = next
    changed()
  }

  async function download(account: SteamAccount | undefined, log: Log, abort: AbortController): Promise<void> {
    const total = wanted.files.reduce((sum, { size }) => sum + size, 0)
    let looking: NodeJS.Timeout | undefined
    let late = false
    const waiting = setTimeout(() => {
      late = true
      abort.abort()
    }, patience)
    try {
      const folder = options.open()
      const step = (next: ToolStep) => {
        if (next.step === 'downloading') {
          clearTimeout(waiting)
          log(`Signed in to Steam. Downloading ${wanted.name}.`)
          let done = 0
          looking ??= setInterval(() => {
            done = Math.max(done, written(folder, wanted.files))
            if (done) progress({ stage: 'downloading', done, total })
          }, LOOK_EVERY)
        }
        set(next)
      }
      const tool = runDepotTool(command, wanted, folder, account, abort.signal, step)
      if (run) run.tool = tool
      await tool.done
      clearInterval(looking)
      progress(null)
      set({ step: 'checking' })
      await options.take(folder, filesIn(folder), log)
      state = { step: 'idle' }
    } catch (error) {
      const problem = late ? 'Nobody signed in to Steam in time. Try again.' : (error as Error).message
      // The host stopped it: that needs no words.
      state = abort.signal.aborted && !late ? { step: 'idle' } : { step: 'idle', problem }
      if (state.problem) log(state.problem, 'error')
    } finally {
      clearTimeout(waiting)
      clearInterval(looking)
      progress(null)
      options.close()
    }
  }

  return {
    view: (): SteamState => state,
    busy: (): boolean => !!run,
    /** Starts a sign-in, with a QR code unless there is an `account`. The state says how it goes on, and how it ends. */
    start(log: Log, account?: SteamAccount): void {
      if (run) throw Error('A sign-in to Steam is open already.')
      options.ready()
      const abort = new AbortController()
      run = { abort, ended: Promise.resolve() }
      state = { step: 'starting' }
      run.ended = download(account, log, abort).finally(() => {
        run = undefined
        changed()
      })
      changed()
    },
    /** Answers the question for a Steam Guard code. */
    code(text: string): void {
      if (state.step !== 'code' || !run?.tool) throw Error('Steam isn’t asking for a code now.')
      run.tool.code(text)
      set({ step: 'starting' })
    },
    /** Stops the sign-in or the download, and clears away what the last one said. */
    async stop(): Promise<void> {
      const current = run
      current?.abort.abort()
      await current?.ended
      if (state.step === 'idle' && state.problem) set({ step: 'idle' })
    }
  }
}

export type SteamDownload = ReturnType<typeof createSteamDownload>
