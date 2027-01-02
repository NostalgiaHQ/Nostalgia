// The play page: the browser game client, at /play/, joining the server this container runs. It is built apart, in the
// repository's root workspace (apps/play), into a folder whose host.cjs is its server side: this file loads that and
// the web server mounts it. An image built without the folder has no play page.
import fs from 'node:fs'
import type http from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { PasswordCheck } from '../main/join-check.ts'
import type { LocalPlay } from '../../../../packages/protocol/src/webPlay.ts'
import { modeOf } from '../shared/games.ts'
import type { Mod } from '../games/goldsrc/query.ts'
import { type SiteMod, siteMods, type WebMod, webMods } from '../../../../packages/protocol/src/gameMods.ts'
import type { GameMode } from '../shared/modes.ts'
import type { Snapshot } from '../shared/types.ts'

/** The server the play page joins, as it shows it. */
export type PlayServer = {
  mode: GameMode
  name: string
  map: string
  players: number
  slots: number
  amxx: boolean
  port: number
  /** Players need its password to join. The password itself never goes here: all of this is public. */
  locked: boolean
}

/** What Nostalgia Server gives the play page's server side. */
export type PlayContext = {
  /** The play bundle's folder: host.cjs, the page and the engine's files. */
  dir: string
  /** The game's folder in Valve's game data. */
  mod: WebMod
  /** The folder holding valve and the game's own folder: Valve's game data. Read only. */
  game: string
  /** The game server's own folder of that name, with its plugins and their files. */
  server: string
  /** Nostalgia's map pack's game files (games/cs16/map-pack.ts), laid out as cstrike/, where the image has the pack. */
  pack?: string
  /** Nostalgia's skies (packages/content skies.ts), laid out as cstrike/: Counter-Strike's players see them in place of the map pack's and the game's. */
  skies?: string
  /** Where compressed downloads for players' browsers are kept, for every server of this computer (packages/content bundles.ts). */
  bundles?: string
  /** The server players can join now, or null while it isn't running. */
  running(): PlayServer | null
  /** The server's current run, another object each time it starts, for the Docker image's page to keep file lists by. */
  run?(): object | null
}

/** The play page's server side, mounted at /play/. */
export type PlayHost = {
  /** Answers a GET or HEAD request for `pathname` under /play/ (still URL-encoded, without the /play/). */
  request(req: http.IncomingMessage, res: http.ServerResponse, pathname: string, query: URLSearchParams): void
  /** The page requests a fresh WebTransport ticket at join time. */
  connect?(origin: string): LocalPlay | undefined
  /** Whether what a player at `address` typed is the server's password. */
  joinCheck?: PasswordCheck
}

/** The folder of those downloads in the app's own folder. Nothing is lost with it: they are made again. */
export const BUNDLES = 'web-bundles'

/** What host.cjs exports. */
export type PlayModule = { createPlayHost(context: PlayContext): PlayHost }

/** The play page's server side from the bundle in `context.dir`, or undefined when the image has none. */
export function loadPlay(context: PlayContext): PlayHost | undefined {
  const file = path.join(context.dir, 'host.cjs')
  if (!fs.existsSync(file)) return undefined
  const { createPlayHost } = createRequire(file)(file) as PlayModule
  return createPlayHost(context)
}

/** The folder of a game whose client browsers have, or undefined for one that only the installed game plays. */
export const webMod = (mod: Mod | undefined): WebMod | undefined => webMods.find(known => known === mod)
/** The same of one the site's own play page has too. */
export const siteMod = (mod: Mod | undefined): SiteMod | undefined => siteMods.find(known => known === mod)

/** What a GoldSrc game's play page reads: the game's own files from `folder`, the server's from its engine folder `root`. */
export const playFolders = ({
  dir,
  mod,
  folder,
  root,
  packFiles
}: {
  dir: string
  mod: WebMod
  folder: string
  root: string
  packFiles?: string | null
}): Omit<PlayContext, 'running' | 'skies'> => ({
  dir,
  mod,
  game: folder,
  server: path.join(root, mod),
  // The map pack is Counter-Strike's.
  ...(packFiles && mod === 'cstrike' ? { pack: packFiles } : {})
})

/** The server the play page may join, from Nostalgia Server's snapshot: only while it is online. */
export function playServer({ state, settings }: Pick<Snapshot, 'state' | 'settings'>): PlayServer | null {
  if (state.status !== 'Online') return null
  return {
    mode: modeOf(settings),
    name: state.name || settings.name,
    map: state.map || settings.map,
    players: state.players ?? 0,
    slots: state.slots || settings.slots,
    amxx: state.amxxLoaded ?? false,
    port: settings.port,
    locked: settings.joinPassword !== ''
  }
}
