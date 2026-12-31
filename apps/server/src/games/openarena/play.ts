// An OpenArena server as the page that plays on it needs it: the server as the page shows it, and the packs a player's
// game needs. The page gets the list of all maps' packs, and downloads only those of the maps it plays. What answers it is
// every id Tech 3 game's: idtech3/play.ts for the server's own play/, and idtech3/site.ts for the site. The page itself is
// built apart (apps/play, its openarena folder).
import path from 'node:path'
import { schedule } from '../../main/rotation.ts'
import type { Content } from '../../main/web-content.ts'
import type { SnapshotOf } from '../../shared/types.ts'
import type { PlayHost } from '../../web/play.ts'
import { listPacks, type PackFolders, type PlayFiles, type SentFile, sentPack } from '../idtech3/packs.ts'
import { createPlay, type Served } from '../idtech3/play.ts'
import { siteContent as packContent } from '../idtech3/site.ts'
import { ownFolder } from './engine.ts'
import { BASE_GAME } from './game-folder.ts'
import type { OpenArenaMode } from './modes.ts'
import { SERVER_PACK } from './packs-pin.ts'

/** The server the play page joins, as it shows it. */
export type OpenArenaPlayServer = {
  game: 'openarena'
  mode: OpenArenaMode
  name: string
  map: string
  /** The rotation's next map, whose pack the page brings ahead of it. Null without a rotation. */
  next: string | null
  players: number
  slots: number
  port: number
  /** Players need its password to join. The password itself never goes here: all of this is public. */
  locked: boolean
}

/** Where a server's packs are: the host's game folder, and the server's engine folder with the game code. */
export type PackSource = { folder: string; root: string }

/** The server the play page may join, from Nostalgia Server's snapshot: only while it is online. */
export function playServer({
  state,
  settings
}: Pick<SnapshotOf<'openarena'>, 'state' | 'settings'>): OpenArenaPlayServer | null {
  if (state.status !== 'Online') return null
  const map = state.map || settings.map
  const { next } = schedule(settings, map, 0)
  return {
    game: 'openarena',
    mode: settings.mode,
    name: state.name || settings.name,
    map,
    next: next && next !== map ? next : null,
    players: state.players ?? 0,
    slots: state.slots || settings.slots,
    port: settings.port,
    locked: settings.joinPassword !== ''
  }
}

const packFolders = ({ folder, root }: PackSource): PackFolders => ({
  base: BASE_GAME,
  folders: [ownFolder(root), path.join(folder, BASE_GAME)]
})

/** The pack only a server reads: a player's game has no use for its 12 MB. */
const isServers = (name: string): boolean => name.toLowerCase() === SERVER_PACK

/** The packs a player's game may need, or null while the server has no game files. */
export async function playFiles(where: PackSource): Promise<PlayFiles | null> {
  if (!where.folder) return null
  const { base, packs } = await listPacks(packFolders(where))
  return { base, packs: packs.filter(({ name }) => !isServers(name)) }
}

/** The file behind a request for the pack `name`, with its tag. */
export const packFile = async (where: PackSource, name: string): Promise<SentFile | undefined> =>
  where.folder && !isServers(name) ? sentPack(packFolders(where), name) : undefined

export type OpenArenaPlayContext = {
  /** The folder of the page's own files. Without one, or with an empty one, the server has no page to play on. */
  page?: string
  /** Where the server's packs are now. */
  where(): PackSource
  /** The server players can join now, or null while it isn't running. */
  running(): OpenArenaPlayServer | null
}

const served = ({ where, running }: Omit<OpenArenaPlayContext, 'page'>): Served => ({
  running,
  files: () => playFiles(where()),
  pack: name => packFile(where(), name)
})

/** The play page's server side for an OpenArena server, mounted at its play/. */
export const createOpenArenaPlay = (context: OpenArenaPlayContext): PlayHost =>
  createPlay(served(context), context.page)

/** What the site's play page gets from the server while it is listed. */
export const siteContent = (context: Omit<OpenArenaPlayContext, 'page'>): Content => packContent(served(context))
