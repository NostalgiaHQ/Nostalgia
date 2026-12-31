// Types shared by the main process, the preload bridge and the renderer.
import type { GameId, GameSnapshot, Settings } from './games.ts'
import type { GameMode } from './modes.ts'
import type { ShownRelease } from '../../../../packages/protocol/src/releases.ts'

export type { Settings }

export type PoolEntry = { map: string; minutes: number }

/**
 * What every game's server has. Each game adds its own settings to these (games/<id>/settings.ts) and names itself in
 * `game`; shared/games.ts collects them as `Settings`.
 */
export type CommonSettings = {
  /** Which game the server runs: a game's id. */
  game: string
  name: string
  map: string
  slots: number
  port: number
  /** Listens on every network interface, not only this computer. */
  lan: boolean
  /** Open to players on the internet, and on the lists the game's servers go on. Needs `lan`. */
  listed: boolean
  /** What players type to join, or '' for a server anyone can join. */
  joinPassword: string
  folder: string
  rotate: boolean
  pool: PoolEntry[]
}

export type Plugin = {
  id: string
  name: string
  description: string
  required?: boolean
  tier?: number
  /**
   * Files the plugin makes every client download (it precaches them), relative to the game folder: stock files
   * resolve in cstrike/ then valve/, others are the plugin's own. The web client's manifest lists them, so the game
   * never falls back to its own slow downloader. Measured from a browser join with the plugin on.
   */
  precache?: readonly string[]
  /** AMX Mod X modules it needs beyond the ones every server loads (csx, cstrike), loaded only where it runs. */
  modules?: readonly string[]
  /** Settings the host chooses for it. They apply when the server starts. */
  options?: readonly PluginOption[]
}

/** One of a plugin's settings: a choice of a few values, one of them the default. */
export type PluginOption = {
  id: string
  name: string
  description: string
  /** Without a kind, a choice of a few values. A picture is one the host uploads: its value is the picture's hash, or '' for the built-in one. */
  kind?: 'picture'
  /** Empty for a picture. */
  choices: readonly PluginChoice[]
  /** The id of the choice a server has until its host picks one. Without it, the first choice. */
  default?: string
  /**
   * The plugin's other settings whose choices change this setting's climbs, by id. Each choice's `climbs` are keyed by
   * those settings' choice ids, joined with spaces in this order; without any, by ''.
   */
  climbsBy?: readonly string[]
}

export type PluginChoice = {
  id: string
  name: string
  /** What the choice means for players, in a sentence. */
  description: string
  /** A figure beside the choice's name, such as the XP a kill earns. */
  tag?: string
  /**
   * The kills it takes to reach each level, from level 1 up (0 for a level a player starts at), keyed as the setting's
   * `climbsBy` says. When a setting's choices have these, the Plugins tab draws each climb on the choice's card.
   */
  climbs?: Readonly<Record<string, readonly number[]>>
  /** Console variables the choice sets while its plugin is on, by name. */
  cvars?: Readonly<Record<string, string>>
  /** AMX Mod X modules the plugin needs with this choice, beyond its own. */
  modules?: readonly string[]
  /** Plugins of a game mode's own plugin list that the choice leaves out, by file name. */
  without?: readonly string[]
}

export type LogLevel = 'info' | 'error' | 'success' | 'output' | 'input'

export type LogEntry = { time: number; level: LogLevel; message: string }

/** The team a message went to: one of the games' teams, or the writer's own where the game doesn't name it. */
export type ChatTeam = Exclude<Team, 'FREE'> | 'own'

/**
 * A message in the game's chat. `name` is empty for the server's own. `team` is there when only that team could read it,
 * and `mark` says what kept its writer out of the match.
 */
export type ChatMessage = {
  id: number
  time: number
  from: 'player' | 'server'
  name: string
  text: string
  team?: ChatTeam
  mark?: 'dead' | 'watching'
}

/** The most characters of a message a host sends. The games show no longer ones. */
export const CHAT_LENGTH = 120

/**
 * A player, as the server's query answers. With the admin plugin running, also their user ID (for the admin
 * commands), their role and whether they are a bot.
 */
export type Player = { name: string; score: number; seconds: number; userid?: number; role?: Role; bot?: boolean }

/** The admin plugin's roles, from least to most. */
export type Role = 'moderator' | 'admin' | 'owner'

/** A saved admin: known by their web client's secret ("key") or by name and password. */
export type AdminEntry = { id: number; role: Role; name: string; via: 'key' | 'password'; by: string }
/** An invite code waiting to be used. The code itself is shown once, when it is made: only its hash is kept. */
export type InviteEntry = { id: number; role: Role; until: number }
/** A ban; `until` is 0 for one that lasts until it is lifted. */
export type BanEntry = { id: number; name: string; until: number; by: string }
/** The Admins section: the admin plugin's file, without the hashes. Times are in milliseconds. */
export type AdminView = { admins: AdminEntry[]; invites: InviteEntry[]; bans: BanEntry[] }

/**
 * Where an admin moves a player: Counter-Strike's teams, Half-Life's by their player models, Quake III Arena's, Day of
 * Defeat's and Enemy Territory's, into a match without teams (FREE), or to watch.
 */
export type Team = 'T' | 'CT' | 'hgrunt' | 'scientist' | 'blue' | 'red' | 'Allies' | 'Axis' | 'FREE' | 'SPEC'
/** What the host can do from the Players section and the Admins section. Player actions need the server online. */
export type AdminAction =
  | { kind: 'grant'; userid: number; role: Role }
  | { kind: 'revoke'; userid: number }
  | { kind: 'team'; userid: number; team: Team }
  | { kind: 'kick'; userid: number }
  /** Minutes; 0 bans until the ban is lifted. */
  | { kind: 'ban'; userid: number; minutes: number }
  | { kind: 'invite'; role: Role }
  | { kind: 'password'; name: string; password: string; role: Role }
  /** Removes an admin, cancels an invite or lifts a ban. */
  | { kind: 'remove'; id: number }
/** The list after an action, and the new invite code after an invite. */
export type AdminResult = AdminView & { code?: string }

export type ServerStatus = 'Offline' | 'Starting' | 'Online' | 'No response' | 'Stopping' | 'Failed'

/** What a server says about itself. `players` counts bots too. */
export type ServerInfo = {
  name: string
  map: string
  players: number
  slots: number
  bots?: number
  /** It says players need a password. */
  locked?: true
}

export type ServerState = Partial<ServerInfo> & {
  status: ServerStatus
  error?: string
  roster?: Player[]
  amxxLoaded?: boolean
  unconfirmed?: string[]
  since?: number
  next?: string
  until?: number
  /** When the admin plugin last changed its file, while it runs, so the Admins section can read it again. */
  adminsChanged?: number
}

export type MapPackStatus = {
  version: string | null
  available: string | null
  downloading: boolean
  /** A running server still uses the previous copy. */
  pending: boolean
}

/** What every game's server tells its page. Its game adds the settings and its own (`GameSnapshot`). */
export type CommonSnapshot = {
  servicePort?: number
  maps: string[]
  installed: boolean
  /** The installed engine is another build than the one this version of Nostalgia Server was tested with. */
  engineOutdated: boolean
  /** Its engine, or the bots for it, are being installed now. */
  installing: boolean
  address: string
  state: ServerState
  logs: LogEntry[]
  /** What was said on the map the server is on, or was last on. */
  chat: ChatMessage[]
  hasTray: boolean
  gameData: GameData
  mapPack: MapPackStatus
  /** The server's place on the site's list while it's online and listed; absent otherwise. */
  listing?: Listing
  updates: Updates
}

export type Snapshot = CommonSnapshot & GameSnapshot
/** The snapshot of a server of one game. */
export type SnapshotOf<Id extends GameId> = Extract<Snapshot, { game: Id }>

/** How this Nostalgia Server was installed, which decides how it updates. */
export type Install = 'desktop' | 'docker'

/**
 * The version check: checking, up to date, an update out, no answer from GitHub (offline, or on a LAN), or a local
 * build with no release version to compare.
 */
export type UpdateStatus = 'checking' | 'current' | 'available' | 'unreachable' | 'development'

/** The version check and What's new, as the main process sees them (main/updates.ts). */
export type Updates = {
  /** This app's version. */
  running: string
  install: Install
  status: UpdateStatus
  /** The newest release, once GitHub has answered. */
  latest: string | null
  /** How many releases came out after this one, while an update is out. */
  behind: number
  /** When GitHub last answered, in milliseconds. */
  checkedAt: number | null
  /** The desktop app's installer of the newest release for this system, or that release's page; null in Docker. */
  download: { url: string; system: string | null } | null
  /** Newest first, with which ones this install runs and which its host hasn't seen. */
  releases: ShownRelease[]
  /** Unseen releases: the bell lights while there are any. */
  unread: number
}

/** Where a listed server stands with the site: being checked, on the list, or kept off it and why. */
export type Listing = { status: 'checking' | 'listed' | 'problem'; text: string }

/** A game's own files: whether the game folder holds them, whether this host can download them (Counter-Strike's from
 * Steam), and whether they are downloading now. */
export type GameData = { found: boolean; steam: boolean; downloading: boolean }

/**
 * How far a container is with the full version of a game whose free files it can download: none of it, its main file
 * with the free patch still to come (`busy` while that downloads), or all of it. The host brings the main file.
 */
export type FullGame = {
  step: 'none' | 'patch' | 'done'
  busy: boolean
  /** The host's own copy on its way from Steam, in a container that can fetch it. */
  steam?: SteamState
}

/**
 * A sign-in to Steam and the download after it. `qr` has the rows of the code to scan (`1` for a dark square), `code`
 * waits for a Steam Guard code, and `confirm` for the host's yes in the Steam app. `idle` says why the last one failed.
 */
export type SteamState =
  | { step: 'idle'; problem?: string }
  | { step: 'starting' | 'confirm' | 'downloading' | 'checking' }
  | { step: 'qr'; rows: string[] }
  | { step: 'code'; from: 'app' | 'email'; wrong: boolean }

/** A sign-in with a Steam account, for a game's full version. */
export type SteamPassword = { game: GameId; name: string; password: string; code?: string }

/** A part of the main file a page uploads, from byte `at` of `size`. `id` tells one upload from another. */
export type UploadPart = { id: string; at: number; size: number; data: Uint8Array }

/** A game's own files in a container: their state, and the folder every server of the game reads them from. */
export type SharedFiles = GameData & {
  folder: string
  /** The host chooses the folder on its own computer: the desktop app's, for a game it doesn't download itself. */
  chosen?: true
  /** Only for a game with a full version that the host brings. */
  fullGame?: FullGame
}

/** How many of a game's servers lack its engine, how many have an older one (`waiting`: those of them that run, which
 * have to stop first), and whether one is being installed now. */
export type GameEngines = { missing: number; outdated: number; waiting: number; installing: boolean }

/** The files of a game to download into a container, and the id of the licence its host accepted for them, if any. */
export type GameDownload = { game: GameId; licence?: string }

/** A download's progress: its stage (downloading, verifying…) and bytes. */
export type Progress = { stage: string; done: number; total: number }

/** News of the download of a game's files in a container: how far it is, or null as it ends. */
export type GameProgress = { game: GameId; progress: Progress | null }

/** What the preload script exposes to the renderer as `window.nostalgia`. */
export type NostalgiaApi = {
  mac: boolean
  /** The page runs in a browser, served by the Docker image's web server, not in the desktop app. */
  web: boolean
  snapshot(): Promise<Snapshot>
  save(settings: Settings): Promise<Snapshot>
  install(): Promise<Snapshot>
  /** Replaces the engine with the build this version was tested with. The server must be stopped. */
  updateEngine(): Promise<Snapshot>
  installBots(): Promise<Snapshot>
  /** Downloads the game's own files. `licence` is the id of the one the host accepted for them, if they have one. */
  downloadGame(licence?: string): Promise<Snapshot>
  refreshMaps(): Promise<Snapshot>
  start(): Promise<void>
  stop(): Promise<void>
  command(text: string): Promise<void>
  /** Says something to everyone in the game, as the server. */
  say(text: string): Promise<void>
  changeMap(map: string): Promise<void>
  admins(): Promise<AdminView>
  adminAction(action: AdminAction): Promise<AdminResult>
  /** Saves whether players on this computer are admins, and applies it to a running server at once. */
  localAdmin(on: boolean): Promise<Snapshot>
  clear(): Promise<void>
  copy(kind: 'address' | 'logs'): Promise<void>
  hide(): Promise<unknown>
  /** The play page's address, where this Nostalgia Server serves one (the Docker image built with apps/play), or null. */
  playPage(): Promise<string | null>
  /** Turns a picture, fitted to the advertisement size, into a stored sprite; the setting's value is its hash. */
  advertPicture(image: AdvertImage): Promise<AdvertPictureInfo>
  /** A stored picture, or the built-in one for ''. */
  advertPreview(hash: string): Promise<AdvertPictureInfo>
  /** Asks GitHub for the newest release now, unless it was asked in the last minute. */
  checkUpdates(): Promise<Updates>
  /** The host opened What's new: the newest release counts as seen. */
  seenUpdates(): Promise<Updates>
  onState(callback: (state: ServerState) => void): void
  onLog(callback: (entry: LogEntry) => void): void
  /** A new message, or null as a new map starts, which clears the chat. */
  onChat(callback: (message: ChatMessage | null) => void): void
  onRefresh(callback: (snapshot: Snapshot) => void): void
  /** A download's progress, then null when it ends. */
  onProgress(callback: (progress: Progress | null) => void): void
}

/** IPC channels the renderer may invoke; each maps to an `NostalgiaApi` method of the same name. */
export const channels = [
  'snapshot',
  'save',
  'install',
  'updateEngine',
  'installBots',
  'downloadGame',
  'refreshMaps',
  'start',
  'stop',
  'command',
  'say',
  'changeMap',
  'admins',
  'adminAction',
  'localAdmin',
  'clear',
  'copy',
  'checkUpdates',
  'seenUpdates',
  'advertPicture',
  'advertPreview'
] as const

/** A picture the page decoded: raw RGBA bytes as base64, 4 per pixel. */
export type AdvertImage = { width: number; height: number; data: string; dither?: boolean }

/** A stored advertisement picture, as the settings page shows it. `hash` is '' for the built-in one. */
export type AdvertPictureInfo = {
  hash: string
  width: number
  height: number
  /** Has see-through areas. */
  transparent: boolean
  colors: number
  /** The sprite file's size in bytes. */
  bytes: number
  /** The picture as the game draws it: RGBA, as base64. */
  pixels: string
}

/** One server on the list of the servers a container or the desktop app runs. */
export type FleetServer = {
  id: number
  name: string
  game: GameId
  mode: GameMode
  map: string
  port: number
  slots: number
  status: ServerStatus
  /** Players, bots among them, while it's online. */
  players: number
  bots: number
  /** Why it failed, when it did. */
  error?: string
  /** Players need its password to join. */
  locked?: true
  /** On the site's list now. */
  listed: boolean
  /** Its engine and the game data are in place, so it can start. */
  ready: boolean
  /** Its engine is being installed now. */
  installing?: true
  /** It runs on older game files than the container has now, and takes those when it restarts. */
  stale?: true
}

/** Every server a container or the desktop app runs, and what they share. */
export type Fleet = {
  servers: FleetServer[]
  /** The most servers one host runs. */
  max: number
  /** The page's own port, which no server may take, or 0 in the desktop app, whose page has none. */
  webPort: number
  servicePort?: number
  /** The port a new server gets unless the host types another, or null when none is free. */
  nextPort: number | null
  /** Each game's own files, which every server of the game shares. */
  gameData: Readonly<Record<GameId, SharedFiles>>
  /** Each game's engines, where the servers download their own: in the desktop app. */
  engines?: Readonly<Record<GameId, GameEngines>>
  mapPack: MapPackStatus
  updates: Updates
}

/** What the host chooses for a server on the list: its name, mode, port and player slots. */
export type ServerDraft = { name: string; mode: GameMode; port: number; slots: number }
/** A new server, with the server whose rules, bots and maps it starts from, or null for the defaults. */
export type NewServer = ServerDraft & { from: number | null }
/** New choices for the server with this id. */
export type ServerEdit = ServerDraft & { id: number }

/** The calls about the list of servers: the Docker page makes them at /api/<name>; a server's own page makes `channels` under its path. */
export const fleetChannels = [
  'servers',
  'addServer',
  'editServer',
  'removeServer',
  'startServer',
  'stopServer',
  'downloadGame',
  'patchGame',
  'cancelUpload',
  'steamQr',
  'steamPassword',
  'steamCode',
  'steamStop',
  'restartStale',
  'installEngines',
  'chooseFolder',
  'refreshMaps',
  'checkUpdates',
  'seenUpdates'
] as const

/** The calls that carry a secret: only over HTTPS, or from the machine the container runs on. */
export const secretChannels: readonly (typeof fleetChannels)[number][] = ['steamPassword', 'steamCode']
