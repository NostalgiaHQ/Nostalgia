import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { CHAT_LENGTH, type ChatMessage } from '../shared/types.ts'
import type { LogEntry, LogLevel, ServerState, ServerStatus, Settings } from '../shared/types.ts'
import {
  checkPort,
  type ConsoleLink,
  freePort,
  logFile,
  readLines,
  stdioLink,
  tailLines,
  xrconArgs,
  xrconLink
} from './console.ts'
import { type ChatLine, hideCodes, plainText } from '../games/chat.ts'
import type { GameDriver, GameRun, Launch, RunTools } from '../games/driver.ts'
import { validDownloadUrl } from './downloads.ts'
import { type GameLog, openLog } from './game-log.ts'
import { driverOf } from './games.ts'
import { checkRconPassword, rconLink } from './rcon.ts'
import type { GameId } from '../shared/games.ts'

/**
 * A running server: its process and console, and what its game keeps of it (GameRun: the settings, the map and the
 * game's own notes).
 */
export type Run = GameRun<Settings> & {
  child?: ChildProcessWithoutNullStreams
  /** The server's console: commands go in through it. */
  link?: ConsoleLink
  /** The engine's log, for a game whose chat is read there. */
  gameLog?: GameLog
  /** On Windows, the engine's log file being followed for its output. */
  tail?: { stop(): Promise<void> }
  closed?: Promise<void>
  timer?: NodeJS.Timeout
  fallback?: NodeJS.Timeout
  deadline?: number
  stopping?: boolean
  failure?: string
  since?: number
  /** Where players' games download files from, as last set. */
  downloadUrl?: string
}

/** The most messages of a map the chat keeps. */
const CHAT_KEPT = 300

/** How long a server may take to stop by itself, in milliseconds, unless its game says so (`stopLimit`). */
const STOP_LIMIT = 2000

/** A console line that says something to everyone on the server. */
const SAY = /^say (?:"([^"]*)"|(.*))$/

export function schedule(
  { rotate, pool }: Pick<Settings, 'rotate' | 'pool'>,
  current: string,
  started: number
): { next?: string; until?: number } {
  if (!rotate) return {}
  const index = pool.findIndex(item => item.map === current)
  // A manually selected guest map runs for 20 minutes, then rejoins the pool.
  const minutes = pool[index]?.minutes ?? 20
  return { next: pool[(index + 1) % pool.length]?.map, until: started + minutes * 60000 }
}

/**
 * Runs one game server: starts its process, reads its console, asks it who is playing and stops it. What the console's
 * lines mean, which lines change a setting or the map, and how a rotation is carried out are its game's (the driver).
 */
export class Server extends EventEmitter {
  state: ServerState = { status: 'Offline' }
  logs: LogEntry[] = []
  /** What was said on this map. It is kept here only. */
  chat: ChatMessage[] = []
  private lastMessage = 0
  run: Run | null = null
  private readonly launcher: (settings: Settings) => Launch
  /** Nostalgia's map pack, where this build has it. */
  private readonly pack: () => string | null
  /** The driver of a server's game. */
  private readonly driver: (run: Run) => GameDriver<Settings>
  private readonly tools: RunTools = {
    log: (message, level) => this.log(message, level),
    changeMap: map => this.changeMap(map)
  }

  /** `drivers` gives each game's driver: the games Nostalgia Server runs, unless a test brings its own. */
  constructor(
    launcher: (settings: Settings) => Launch,
    pack: () => string | null = () => null,
    drivers: (game: GameId) => GameDriver<Settings> = driverOf
  ) {
    super()
    this.launcher = launcher
    this.pack = pack
    this.driver = run => drivers(run.settings.game)
  }

  update(status: ServerStatus, details: Partial<ServerState> = {}): void {
    this.state = { status, ...details }
    this.emit('state', this.state)
  }

  log(message: string, level: LogLevel = 'info'): void {
    const line: LogEntry = { time: Date.now(), level, message: message.slice(0, 2048) }
    this.logs.push(line)
    if (this.logs.length > 500) this.logs.shift()
    this.emit('log', line)
  }

  /** A line that may be of the chat: the console's, or the engine's log's for a game that has its chat there. */
  heardChat(run: Run, line: string): void {
    const news = this.driver(run).chat.heard(run, line)
    if (!news) return
    if (news === 'map') return this.clearChat()
    this.addChat(news)
  }

  private addChat(line: ChatLine): void {
    const message: ChatMessage = { id: ++this.lastMessage, time: Date.now(), ...line, text: hideCodes(line.text) }
    this.chat.push(message)
    if (this.chat.length > CHAT_KEPT) this.chat.shift()
    this.emit('chat', message)
  }

  /** The console of a game that prints nothing of what is said through it: the chat gets that from the lines sent. */
  private withChat(link: ConsoleLink): ConsoleLink {
    return {
      ...link,
      send: command => {
        link.send(command)
        const [, quoted, bare] = SAY.exec(command) ?? []
        const text = plainText(quoted ?? bare ?? '')
        if (text) this.addChat({ from: 'server', name: '', text })
      }
    }
  }

  private clearChat(): void {
    if (!this.chat.length) return
    this.chat = []
    this.emit('chat', null)
  }

  /** Says something to everyone in the game. The chat shows it once the game has said it, or as it is sent (`silent`). */
  say(value: unknown): void {
    if (typeof value !== 'string') throw Error('Expected a message.')
    const text = plainText(value)
    if (!text) throw Error('Type a message first.')
    if (text.length > CHAT_LENGTH) throw Error(`Keep the message to ${CHAT_LENGTH} characters.`)
    const link = this.run?.link
    if (this.state.status !== 'Online' || !this.run || !link)
      throw Error('Start the server before you write to its players.')
    link.send(this.driver(this.run).chat.say(this.run, text))
  }

  async start(settings: Settings): Promise<void> {
    if (this.run) throw Error('A server is already active.')
    const run: Run = { settings, notes: undefined }
    this.run = run
    this.update('Starting')
    this.clearChat()
    try {
      const launch = this.launcher(settings)
      run.notes = this.driver(run).begin(launch)
      run.root = launch.options.cwd
      await checkPort(settings.port, settings.lan)
      const xrcon = launch.console === 'xrcon' ? await freePort() : 0
      const remote = typeof launch.console === 'object' ? launch.console : undefined
      if (remote) checkRconPassword(remote.password)
      if (this.driver(run).chat.logTo) run.gameLog = await openLog(settings.port, line => this.heardChat(run, line))
      if (this.run !== run) return run.gameLog?.close()
      let args = launch.args
      const log = path.join(launch.options.cwd, logFile)
      if (xrcon) {
        args = [...args, ...xrconArgs(xrcon)]
        // The engine truncates its log when it opens it; a stale one must not be read as this run's output.
        fs.rmSync(log, { force: true })
      }
      this.log(`Starting ${settings.map} on UDP port ${settings.port}.`)
      const child = spawn(launch.file, args, {
        windowsHide: true,
        ...launch.options,
        stdio: 'pipe'
      }) as ChildProcessWithoutNullStreams
      run.child = child
      child.stdin.on('error', () => {}) // The child can exit while quit is in flight.
      // The game has no reason to print the console's password. If it ever does, nobody sees it.
      const clean = (text: string) => (remote ? text.replaceAll(remote.password, '•••') : text)
      const output = (text: string) => this.heard(run, clean(text))
      if (xrcon) {
        // The log has every line; anything on the pipes would repeat it. They are still drained, so they never fill.
        child.stdout.resume()
        child.stderr.resume()
        run.tail = tailLines(log, output)
        run.link = xrconLink(xrcon, message => this.log(message, 'error'))
      } else {
        readLines(child, output)
        run.link = remote
          ? rconLink({
              port: settings.port,
              password: remote.password,
              line: text => this.read(run, stripVTControlCharacters(clean(text))),
              report: message => this.log(message, 'error')
            })
          : stdioLink(child)
      }
      if (this.driver(run).chat.silent) run.link = this.withChat(run.link)
      child.once('error', e => {
        run.failure = e.message
      })
      run.closed = new Promise<void>(resolve => {
        child.once('close', async (code, signal) => {
          clearInterval(run.timer)
          clearTimeout(run.fallback)
          run.link?.close()
          run.gameLog?.close()
          // The last lines the engine logged come before the stop or failure they explain.
          await run.tail?.stop()
          this.run = null
          if (run.stopping) {
            this.log('Server stopped.')
            this.update('Offline')
          } else {
            this.fail(run.failure || 'Server exited (' + (signal || code) + '). See the console for details.')
          }
          resolve()
        })
      })
      run.deadline = Date.now() + 30000
      run.timer = setInterval(() => this.poll(run, settings.port), 2000)
    } catch (error) {
      run.gameLog?.close()
      if (this.run === run) {
        this.run = null
        this.fail(error instanceof Error ? error.message : String(error))
      }
    }
  }

  /** One line the game server printed. */
  heard(run: Run, text: string): void {
    text = stripVTControlCharacters(text).replace(/^\[\d\d:\d\d:\d\d\] /, '')
    text = this.driver(run).plainLine?.(text) ?? text
    if (!run.link?.own?.(text)) this.read(run, text)
  }

  /** One line of the console, printed or a command's answer, without the terminal's colours or its time. */
  private read(run: Run, text: string): void {
    const driver = this.driver(run)
    if (driver.heard(run, text) === true) return
    if (!driver.chat.logTo) this.heardChat(run, text)
    const shown = driver.shownLine?.(text) ?? text
    if (shown.trim()) this.log(hideCodes(shown), 'output')
  }

  fail(message: string): void {
    this.log(message, 'error')
    this.update('Failed', { error: message })
  }

  /** Applies settings saved while the server runs, as far as its game can without a restart. */
  configure(settings: Settings): void {
    const run = this.run
    if (!run?.child) return
    const rotationChanged =
      JSON.stringify(run.settings.pool) !== JSON.stringify(settings.pool) || run.settings.rotate !== settings.rotate
    for (const line of this.driver(run).configure(run, settings, rotationChanged)) run.link?.send(line)
    if (rotationChanged) run.mapSince = Date.now()
    run.settings = settings
  }

  /**
   * Names where players' games download the files they lack (from downloads.ts), or '' to leave it to the engine. Kept
   * until the server stops, so it's sent again only when it changes.
   */
  downloadFrom(url: string): void {
    const run = this.run
    // The engine starts with none.
    if (this.state.status !== 'Online' || !run?.link || (run.downloadUrl ?? '') === url) return
    if (url && !validDownloadUrl(url)) {
      this.log(`Ignoring the download address ${url}: it isn't an http:// or https:// address ending in /.`, 'error')
      return
    }
    run.downloadUrl = url
    // A game that names no address has nothing to send.
    const line = this.driver(run).downloadFrom(url)
    if (line) run.link.send(line)
  }

  changeMap(map: string): void {
    if (this.state.status !== 'Online') throw Error('The server must be online to change maps.')
    const run = this.run
    if (!run?.child) throw Error('Choose a map this server offers.')
    const line = this.driver(run).changeMap(run, map, this.pack())
    this.log('Changing map to ' + map + '…')
    run.mapSince = Date.now()
    run.link?.send(line)
  }

  /** The console of the server once it is online, for lines its game's own code sends. */
  console(): ConsoleLink {
    const link = this.run?.link
    if (this.state.status !== 'Online' || !link) throw Error('Wait for the server to come online, or stop it.')
    return link
  }

  /** A command the host typed: one of Nostalgia's own, or one of those its game lets through to the server. */
  command(value: unknown): void {
    if (typeof value !== 'string') throw Error('Expected a command.')
    const text = value.trim()
    const run = this.run
    const passed = run ? this.driver(run).commands(run) : []
    if (text === 'help') {
      this.log('Commands: ' + [...passed, 'say <message>', 'changelevel <map>', 'clear', 'help'].join(', '))
      return
    }
    if (this.state.status !== 'Online') throw Error('Start the server before sending a command.')
    if (text.startsWith('changelevel ')) return this.changeMap(text.slice(12))
    const allowed = passed.includes(text) || /^say [\p{L}\p{N} .,!?_-]{1,120}$/u.test(text)
    if (!allowed) throw Error('Unknown command or invalid arguments. Type help for commands.')
    this.log('> ' + text, 'input')
    run?.link?.send(text)
  }

  async poll(run: Run, port: number): Promise<void> {
    const driver = this.driver(run)
    const info = await driver.query(port)
    const players = info?.players ? await driver.players(port) : []
    if (this.run !== run || run.stopping) return
    if (!info) {
      if (Date.now() > (run.deadline ?? 0) && this.state.status !== 'No response') {
        this.log(`No reply from ${driver.engine}. Check server output and UDP port forwarding.`, 'error')
        this.update('No response')
      }
      return
    }
    if (this.state.status !== 'Online') this.log('Server is responding. Ready for players.', 'success')
    // The engine keeps the address on every map until it stops.
    if (!run.since && run.gameLog && driver.chat.logTo) run.link?.send(driver.chat.logTo(run.gameLog.port))
    run.since ||= Date.now()
    run.deadline = Date.now() + 10000
    if (run.map !== info.map) {
      driver.mapChanged(run, this.tools)
      run.map = info.map
      run.mapSince = Date.now()
    }
    const rotation = schedule(run.settings, info.map, run.mapSince ?? Date.now())
    this.update('Online', { ...info, roster: players, since: run.since, ...rotation, ...driver.online(run, players) })
    driver.answered?.(run)
    const { next, until } = rotation
    if (next && until && run.link) driver.rotate(run, { next, until, players: info.players }, this.pack(), this.tools)
  }

  async stop(): Promise<void> {
    const run = this.run
    if (!run) return
    if (!run.child) {
      this.run = null
      this.update('Offline')
      return
    }
    if (run.stopping) return run.closed
    run.stopping = true
    clearInterval(run.timer)
    this.update('Stopping')
    run.link?.close('quit')
    run.fallback = setTimeout(
      () => {
        run.child?.kill('SIGKILL')
      },
      this.driver(run).stopLimit ?? STOP_LIMIT
    )
    return run.closed
  }
}
