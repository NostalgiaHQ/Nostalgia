// The servers one Docker container (design/multi-server.html, option A) or one desktop app (design/desktop-games.html)
// runs: a controller each, with its own engine folder and settings file, sharing the version check and, with the other
// servers of its game, the game's own files and their download. Server 1 keeps the paths a single server always had, so
// a volume or an app from before has it where it was; each added server has a folder in servers/.
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { filesOf, GAME_IDS, type GameId, GAMES, isGameId, modeOf, requireLicence, withMode } from '../shared/games.ts'
import { isGameMode } from '../shared/modes.ts'
import { nextPort, portProblem, type PortUser } from '../shared/ports.ts'
import type {
  Fleet,
  FleetServer,
  GameEngines,
  fleetChannels,
  GameDownload,
  GameProgress,
  NewServer,
  ServerDraft,
  ServerEdit,
  ServerStatus,
  Settings,
  SharedFiles,
  UploadPart
} from '../shared/types.ts'
import { createAdvertStore } from './advert-store.ts'
import { defaults, savedGame, validate } from './config.ts'
import { type Controller, createController, type Host } from './controller.ts'
import { createPackStore } from './pack-store.ts'
import { createGameData, type SharedGameData } from './game-data.ts'
import { driverOf } from './games.ts'
import type { FullGameIntake, GameDriver, Log } from '../games/driver.ts'
import { steamAccount, steamCode, type SteamDownload } from './steam-download.ts'
import { createUpdates } from './updates.ts'
import { BUNDLES } from '../web/play.ts'

/** The most servers one host runs: as many as the site lists from one address. */
export const MAX_SERVERS = 8
/** The list of servers, by id, in the order the page shows them, and which of them are running. */
export const LIST_FILE = 'servers.json'

export type FleetChannel = (typeof fleetChannels)[number]

/** Where a server keeps its engine and settings, and the folder that holds both when it has one of its own. */
export type ServerPaths = { root: string; file: string; dir?: string }

export function serverPaths(data: string, id: number): ServerPaths {
  if (id === 1) return { root: path.join(data, 'engine-v1'), file: path.join(data, 'server.json') }
  const dir = path.join(data, 'servers', String(id))
  return { dir, root: path.join(dir, 'engine-v1'), file: path.join(dir, 'server.json') }
}

/** The ids in servers.json as read back: whole numbers from 1 to MAX_SERVERS, each once, or server 1 alone. */
export function parseList(data: unknown): number[] {
  const ids = (data as { servers?: unknown } | null)?.servers
  if (!Array.isArray(ids)) return [1]
  const valid = ids.filter(
    (id, index): id is number =>
      Number.isInteger(id) && (id as number) >= 1 && (id as number) <= MAX_SERVERS && ids.indexOf(id) === index
  )
  return valid.length ? valid : [1]
}

/** The running servers in servers.json as read back: servers on the list, in its order. */
export function parseRunning(data: unknown, ids: readonly number[]): number[] {
  const running = (data as { running?: unknown } | null)?.running
  return Array.isArray(running) ? ids.filter(id => running.includes(id)) : []
}

/** servers.json: the servers, and those running now, or when the container last stopped. */
type List = { ids: number[]; running: number[] }

function readList(file: string): List {
  try {
    const data: unknown = JSON.parse(fs.readFileSync(file, 'utf8'))
    const ids = parseList(data)
    return { ids, running: parseRunning(data, ids) }
  } catch {
    return { ids: [1], running: [] }
  }
}

function writeList(file: string, { ids, running }: List): void {
  fs.writeFileSync(file + '.tmp', JSON.stringify({ servers: ids, running }, null, 2) + '\n')
  fs.renameSync(file + '.tmp', file)
}

/** Running in any form: starting, online, not answering or stopping. */
const isRunning = (status: ServerStatus): boolean => status !== 'Offline' && status !== 'Failed'

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** The smallest id no server has. */
export const freeId = (ids: readonly number[]): number => {
  let id = 1
  while (ids.includes(id)) id++
  return id
}

/** A draft from the page, checked: its fields' types and ranges. Names and ports are checked with the settings. */
export function parseDraft(input: unknown): ServerDraft {
  const { name, mode, port, slots } = (input ?? {}) as Partial<Record<keyof ServerDraft, unknown>>
  if (typeof name !== 'string') throw Error('Give the server a name.')
  if (!isGameMode(mode)) throw Error('Choose a game mode.')
  if (typeof port !== 'number' || typeof slots !== 'number') throw Error('Choose a port and the number of players.')
  return { name, mode, port, slots }
}

/**
 * A new server's settings: the defaults, or another server's rules, bots and maps, with the host's choices. Maps the
 * chosen mode doesn't offer give way to its own (validate). The other server's password stays its own.
 */
export function newSettings(base: Settings, draft: ServerDraft, pack: string | null = null): Settings {
  const { name, port, slots } = draft
  return validate({ ...withMode(base, draft.mode), name, port, slots, joinPassword: '' }, pack)
}

/** A server's settings with the host's new name, mode, port and players. Everything else stays. */
export const editedSettings = (settings: Settings, draft: ServerDraft): Settings => ({
  ...withMode(settings, draft.mode),
  name: draft.name,
  port: draft.port,
  slots: draft.slots
})

/** A server as the list shows it. */
export function summary(id: number, controller: Controller): FleetServer {
  const settings = controller.settings()
  const state = controller.server.state
  const online = state.status === 'Online'
  return {
    id,
    name: state.name || settings.name,
    game: settings.game,
    mode: modeOf(settings),
    map: state.map || settings.map,
    port: settings.port,
    slots: state.slots || settings.slots,
    status: state.status,
    players: online ? (state.players ?? 0) : 0,
    bots: online ? (state.bots ?? 0) : 0,
    ...(state.status === 'Failed' && state.error ? { error: state.error } : {}),
    ...(settings.joinPassword ? { locked: true as const } : {}),
    listed: online && controller.listing()?.status === 'listed',
    ready: controller.installed() && driverOf(settings.game).hasData(settings.folder),
    ...(controller.installing() ? { installing: true as const } : {}),
    ...(controller.stale() ? { stale: true as const } : {})
  }
}

/** How the host of the desktop app gives a game's own files: from a folder it chooses on its computer. */
export type FolderChoice = {
  /** The games whose files it chooses; the app keeps any other game's itself. */
  games: readonly GameId[]
  /** Asks for the folder: undefined when the host thinks better of it. */
  ask(game: GameId): Promise<string | undefined>
  /** Remembers it, so `folder` then says it. */
  keep(game: GameId, folder: string): void
}

export type FleetOptions = {
  /** The data volume, or the desktop app's own folder. */
  data: string
  /** The folder each game's servers read its own files from: one a game, so they download once for all of them. */
  folder: (game: GameId) => string
  /** Lets the host choose that folder, where it has them on its own computer. */
  choose?: FolderChoice
  /** The page's port, which no server may take, or 0 for the desktop app, whose page has none. */
  webPort: number
  /** The servers download their engines, as in the desktop app: each new one starts with that. */
  downloadsEngines?: boolean
  /** SteamCMD, where this host can download the game data with it. */
  steam?: readonly string[]
  /** DepotDownloader, where this host can download a game its host owns with it (main/depot-tool.ts). */
  steamTool?: readonly string[]
  /** What each server's controller gets from the host, beyond its own folders and what the fleet shares. */
  host: Omit<Host, 'root' | 'file' | 'steam' | 'changed' | 'updates' | 'gameData' | 'folder' | 'packs' | 'portProblem'>
  /** Puts the image's engine for `game` in a server's engine folder, as it opens or is added. */
  seed?: (root: string, game: GameId) => void
  /** Called with each server's controller as it opens, and with its id as it is deleted. */
  attach?: (id: number, controller: Controller) => void
  detach?: (id: number) => void
  /** The download of a game's files, for tests. */
  download?: GameDriver['download']
}

export function createFleet(options: FleetOptions) {
  const { data, folder, webPort, host } = options
  const listFile = path.join(data, LIST_FILE)
  /** `servers` with the list's servers when one changes; `refresh` with the whole list; `progress` of a game's download. */
  const events = new EventEmitter()
  const controllers = new Map<number, Controller>()
  // One folder of advertisement pictures for every server, so each keeps the picture it uses.
  const adverts = createAdvertStore(path.join(data, 'adverts'), () =>
    [...controllers.values()].flatMap(controller => {
      const settings = controller.settings()
      return driverOf(settings.game).pictures?.(settings) ?? []
    })
  )
  const list = readList(listFile)
  let ids = list.ids
  /** The servers running now, or when the container last stopped: they start again with it. */
  const running = new Set(list.running)
  let closing = false
  let busy = false
  const save = () => writeList(listFile, { ids, running: ids.filter(id => running.has(id)) })

  const servers = (): FleetServer[] =>
    ids.flatMap(id => {
      const controller = controllers.get(id)
      return controller ? [summary(id, controller)] : []
    })
  const users = (except?: number): PortUser[] =>
    ids.flatMap(id => {
      const settings = id === except ? undefined : controllers.get(id)?.settings()
      return settings ? [{ name: settings.name, port: settings.port }] : []
    })
  const view = (): Fleet => ({
    servers: servers(),
    max: MAX_SERVERS,
    webPort,
    servicePort: host.services?.port,
    nextPort:
      nextPort(
        users().map(user => user.port),
        webPort,
        undefined,
        host.services?.port
      ) ?? null,
    mapPack: packs.view(),
    gameData: Object.fromEntries(GAME_IDS.map(game => [game, files(game)])) as Record<GameId, SharedFiles>,
    ...(options.downloadsEngines
      ? { engines: Object.fromEntries(GAME_IDS.map(game => [game, engines(game)])) as Record<GameId, GameEngines> }
      : {}),
    updates: updates.view()
  })

  /** Every page hears the news: each server's its own snapshot, the list the whole list. */
  const refresh = () => {
    if (closing) return
    for (const controller of controllers.values()) controller.server.emit('refresh', controller.snapshot())
    events.emit('refresh', view())
  }
  const listChanged = () => {
    if (!closing) events.emit('servers', servers())
  }
  const updates = createUpdates({
    file: path.join(data, 'updates.json'),
    version: host.version ?? 'dev',
    install: host.install ?? 'docker',
    url: host.releases,
    changed: refresh
  })
  const packs = createPackStore(data, host.pack ?? null, host.packFetch, refresh)
  /** The servers of a game: they hear of its files' download, which the others have no part in. */
  const serversOf = (game: GameId): Controller[] =>
    [...controllers.values()].filter(controller => controller.settings().game === game)
  /** The games whose files are in the same folder as this one's, itself among them. */
  const together = (game: GameId): GameId[] => GAME_IDS.filter(other => filesOf(other) === filesOf(game))
  /** Each game's own files: one folder and one download for every server that reads them. */
  const gameData = new Map<GameId, SharedGameData>(
    GAME_IDS.filter(game => filesOf(game) === game).map(game => [
      game,
      createGameData({
        driver: driverOf(game),
        folder: () => folder(game),
        steam: options.steam,
        run: options.download,
        progress: value => {
          for (const reader of together(game)) {
            for (const controller of serversOf(reader)) controller.server.emit('progress', value)
            events.emit('progress', { game: reader, progress: value } satisfies GameProgress)
          }
        },
        changed: refresh
      })
    ])
  )
  const dataOf = (game: GameId): SharedGameData => {
    const shared = gameData.get(filesOf(game))
    if (!shared) throw Error('Choose a game this version of Nostalgia Server runs.')
    return shared
  }
  /** The full version of each game that has one its host brings. */
  const intakes = new Map<GameId, FullGameIntake>(
    GAME_IDS.flatMap(game => {
      const intake = driverOf(game).fullGame?.({
        folder: folder(game),
        changed: refresh,
        progress: value => events.emit('progress', { game, progress: value } satisfies GameProgress),
        ...(options.steamTool ? { steamTool: options.steamTool } : {})
      })
      return intake ? [[game, intake] as const] : []
    })
  )
  const intakeOf = (game: unknown): FullGameIntake => {
    const intake = isGameId(game) ? intakes.get(game) : undefined
    if (!intake) throw Error('Choose a game whose full version this host can take in.')
    return intake
  }
  /** A page's call about Steam: the download from there of the game it names, and the fleet once `task` has run. */
  const withSteam = async (
    game: unknown,
    task: (steam: SteamDownload, log: Log) => void | Promise<void>
  ): Promise<Fleet> => {
    const { steam } = intakeOf(game)
    if (!steam) throw Error('This host can’t download from Steam with an account.')
    await task(steam, logOf(game as GameId))
    return view()
  }
  const files = (game: GameId): SharedFiles => {
    const shared = dataOf(game)
    const fullGame = intakes.get(game)?.view()
    return {
      ...(fullGame ? { fullGame } : {}),
      found: driverOf(game).hasData(folder(game)),
      steam: shared.steam,
      downloading: shared.downloading(),
      folder: folder(game),
      ...(options.choose?.games.includes(game) ? { chosen: true as const } : {})
    }
  }
  /** The engines of a game's servers, each of which has its own. */
  const engines = (game: GameId): GameEngines => {
    const all = serversOf(game)
    const { runtime } = driverOf(game)
    const root = (controller: Controller) => controller.root
    return {
      missing: all.filter(controller => !controller.installed()).length,
      outdated: all.filter(controller => runtime.outdated(root(controller))).length,
      waiting: all.filter(controller => !!controller.server.run && runtime.outdated(root(controller))).length,
      installing: all.some(controller => controller.installing())
    }
  }

  /** Installs a game's engine for the servers that lack it, and updates it for those that stand still, one by one. */
  async function installEngines(game: unknown): Promise<Fleet> {
    if (!isGameId(game)) throw Error('Choose a game this version of Nostalgia Server runs.')
    for (const controller of serversOf(game)) {
      if (closing || controller.server.run || controller.installing()) continue
      // Each does nothing where there is nothing for it to do.
      await controller.handlers.install(undefined)
      await controller.handlers.updateEngine(undefined)
    }
    return view()
  }

  /** Asks the host for the folder with a game's own files, which all its servers then use. */
  async function chooseFolder(game: unknown): Promise<Fleet> {
    const { choose } = options
    if (!isGameId(game) || !choose?.games.includes(game)) throw Error('This host keeps that game’s files itself.')
    const idle = () => {
      const running = together(game)
        .flatMap(serversOf)
        .find(controller => controller.active())
      if (running) throw Error(`Stop ${running.settings().name} first.`)
    }
    idle()
    const chosen = await choose.ask(game)
    if (!chosen) return view()
    if (!driverOf(game).hasData(chosen))
      throw Error(`That folder has no ${GAMES[game].name}. Choose ${GAMES[game].files.own}.`)
    // One may have been started while the host was choosing.
    idle()
    choose.keep(game, chosen)
    for (const controller of together(game).flatMap(serversOf)) controller.moved()
    refresh()
    return view()
  }

  /**
   * Keeps servers.json's running servers as they are, so a container that stops, even without warning, starts those
   * again. Stopping them as it closes changes nothing.
   */
  function track(id: number, controller: Controller): void {
    if (closing || isRunning(controller.server.state.status) === running.has(id)) return
    if (running.has(id)) running.delete(id)
    else running.add(id)
    try {
      save()
    } catch (error) {
      controller.server.log(`Could not note in ${LIST_FILE} whether this server runs. ${message(error)}`, 'error')
    }
  }

  function open(id: number): Controller {
    const { root, file } = serverPaths(data, id)
    options.seed?.(root, savedGame(file))
    const controller: Controller = createController({
      ...host,
      root,
      file,
      steam: options.steam,
      updates,
      gameData: dataOf,
      folder,
      packs,
      adverts,
      bundles: path.join(data, BUNDLES),
      portProblem: port => portProblem(port, users(id), webPort, host.services?.port),
      changed: () => {
        if (closing) return
        controller.server.emit('refresh', controller.snapshot())
        listChanged()
      }
    })
    controller.server.on('state', () => {
      track(id, controller)
      listChanged()
    })
    controllers.set(id, controller)
    options.attach?.(id, controller)
    return controller
  }

  function target(input: unknown): Controller {
    const controller = typeof input === 'number' ? controllers.get(input) : undefined
    if (!controller) throw Error('That server is gone. Reload the page.')
    return controller
  }

  /** Runs a change to the list while no other runs, then tells every page. */
  async function change<T>(task: () => T | Promise<T>): Promise<Fleet> {
    if (closing) throw Error('Nostalgia Server is stopping.')
    if (busy) throw Error('Wait for the last change to finish.')
    busy = true
    try {
      await task()
    } finally {
      busy = false
    }
    refresh()
    return view()
  }

  function add(input: unknown): void {
    if (ids.length >= MAX_SERVERS) throw Error(`Nostalgia Server runs ${MAX_SERVERS} servers at most.`)
    const draft = parseDraft(input)
    const from = (input as Partial<NewServer>).from ?? null
    const source = from === null ? undefined : target(from)
    const problem = portProblem(draft.port, users(), webPort, host.services?.port)
    if (problem) throw Error(problem)
    // A server made from the defaults starts on its mode's maps: a Zombie Plague server on zm_ maps.
    const made = newSettings(source?.settings() ?? defaults(draft.mode), draft, packs.current())
    const settings = { ...made, ...host.fixed, folder: folder(made.game) }
    const unfit = driverOf(settings.game).problem?.(settings, host.bundle)
    if (unfit) throw Error(unfit)
    const id = freeId(ids)
    const paths = serverPaths(data, id)
    try {
      fs.mkdirSync(path.dirname(paths.file), { recursive: true })
      fs.writeFileSync(paths.file, JSON.stringify(settings, null, 2), { mode: 0o600 })
      const controller = open(id)
      ids = [...ids, id]
      save()
      // It tells how that goes itself, and offers it again after a failure.
      if (options.downloadsEngines) void Promise.resolve(controller.handlers.install(undefined)).catch(() => {})
    } catch (error) {
      controllers.get(id)?.close()
      controllers.delete(id)
      ids = ids.filter(other => other !== id)
      remove(paths)
      throw error
    }
  }

  async function edit(input: unknown): Promise<void> {
    const draft = parseDraft(input)
    const controller = target((input as Partial<ServerEdit>).id)
    await controller.handlers.save(editedSettings(controller.settings(), draft))
  }

  function remove({ dir, root, file }: ServerPaths): void {
    if (dir) return fs.rmSync(dir, { recursive: true, force: true })
    fs.rmSync(root, { recursive: true, force: true })
    fs.rmSync(file, { force: true })
  }

  async function erase(input: unknown): Promise<void> {
    const controller = target(input)
    const id = input as number
    if (ids.length === 1) throw Error('Keep at least one server.')
    if (controller.active()) throw Error(`Stop ${controller.settings().name} first.`)
    ids = ids.filter(other => other !== id)
    running.delete(id)
    save()
    controllers.delete(id)
    options.detach?.(id)
    await controller.close()
    remove(serverPaths(data, id))
    adverts.clean()
  }

  /** Where a download of a game's files is told: the console of the game's first server, and so a container's log. */
  function logOf(game: GameId): Log {
    const first = serversOf(game)[0]
    return first ? first.server.log.bind(first.server) : () => {}
  }

  /** Runs a download of a game's files, and tells how it went. */
  async function logged(game: GameId, task: (log: Log) => Promise<void>): Promise<Fleet> {
    const log = logOf(game)
    try {
      await task(log)
    } catch (error) {
      log(message(error), 'error')
      throw error
    }
    return view()
  }

  const handlers: Record<FleetChannel, (arg: unknown) => unknown> = {
    servers: () => view(),
    addServer: input => change(() => add(input)),
    editServer: input => change(() => edit(input)),
    removeServer: input => change(() => erase(input)),
    startServer: input => target(input).handlers.start(undefined),
    stopServer: input => target(input).handlers.stop(undefined),
    downloadGame: async input => {
      const { game, licence } = (input ?? {}) as Partial<Record<keyof GameDownload, unknown>>
      if (!isGameId(game)) throw Error('Choose a game this version of Nostalgia Server runs.')
      requireLicence(game, licence)
      return logged(game, log => dataOf(game).download(log))
    },
    patchGame: async input => {
      const { game, licence } = (input ?? {}) as Partial<Record<keyof GameDownload, unknown>>
      const intake = intakeOf(game)
      requireLicence(game as GameId, licence, 'patch')
      return logged(game as GameId, log => intake.finish(log))
    },
    cancelUpload: async input => {
      const { game, id } = (input ?? {}) as { game?: unknown; id?: unknown }
      await intakeOf(game).cancel(String(id))
      return view()
    },
    // The sign-ins answer at once. Every page then follows `fullGame.steam`.
    steamQr: game => withSteam(game, (steam, log) => steam.start(log)),
    steamPassword: input =>
      withSteam((input as { game?: unknown } | null)?.game, (steam, log) => steam.start(log, steamAccount(input))),
    steamCode: input => {
      const { game, code } = (input ?? {}) as { game?: unknown; code?: unknown }
      return withSteam(game, steam => steam.code(steamCode(code)))
    },
    steamStop: game => withSteam(game, steam => steam.stop()),
    // Those that still run on older files of the game. One that fails to start again says so itself.
    restartStale: async game => {
      if (!isGameId(game)) throw Error('Choose a game this version of Nostalgia Server runs.')
      await Promise.all(
        serversOf(game)
          .filter(controller => controller.stale())
          .map(async controller => {
            controller.server.log('Restarting on the new game files.')
            await controller.handlers.stop(undefined)
            await controller.handlers.start(undefined)
          })
      )
      return view()
    },
    installEngines,
    chooseFolder,
    refreshMaps: async () => {
      await packs.refresh()
      return view()
    },
    checkUpdates: () => updates.check(),
    seenUpdates: () => updates.seen()
  }

  /** Starts the servers that were running when the container last stopped, and resolves once each has started. */
  async function resume(): Promise<void> {
    await Promise.all(
      ids
        .filter(id => running.has(id))
        .map(async id => {
          const controller = controllers.get(id)
          if (!controller) return
          controller.server.log('Starting again: it was running when Nostalgia Server stopped.')
          try {
            await controller.handlers.start(undefined)
          } catch (error) {
            controller.server.log(message(error), 'error')
          }
        })
    )
  }

  for (const id of ids) open(id)
  updates.start()
  packs.start()

  return {
    events,
    handlers,
    view,
    ids: () => [...ids],
    get: (id: number) => controllers.get(id),
    /** Takes a part of the main file of a game's full version, from a page. */
    upload: async (game: string, part: UploadPart) => intakeOf(game).part(part),
    resume,
    /** Has every page take the whole of what it shows again. */
    refresh,
    /** A server, a download or an upload is running. */
    active: () =>
      [...controllers.values()].some(controller => controller.active()) ||
      [...gameData.values()].some(shared => shared.downloading()) ||
      [...intakes.values()].some(intake => intake.view().busy) ||
      packs.view().downloading,
    /** Stops every server and the download, and resolves once all have ended. */
    close: async () => {
      closing = true
      updates.stop()
      await Promise.allSettled([
        ...[...gameData.values()].map(shared => shared.close()),
        ...[...intakes.values()].map(intake => intake.close()),
        packs.close(),
        ...[...controllers.values()].map(controller => controller.close())
      ])
    }
  }
}

export type FleetInstance = ReturnType<typeof createFleet>
