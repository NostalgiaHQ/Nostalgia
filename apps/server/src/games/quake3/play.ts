// A Quake III Arena server as the page that plays on it needs it: the server as the page shows it, and the packs a
// player's game needs, which are all of the server's but the full game's main one, where its host has players bring that
// themselves. What answers the page is every id Tech 3 game's: idtech3/play.ts at the server's own play/, and
// idtech3/site.ts for the site. The page itself is built apart (apps/play, its quake3 folder).
import path from 'node:path'
import { MAIN_PACK } from '../../../../../packages/protocol/src/quake3Files.ts'
import type { Content } from '../../main/web-content.ts'
import type { SnapshotOf } from '../../shared/types.ts'
import type { PlayHost } from '../../web/play.ts'
import { listPacks, type PackFolders, type PlayFiles, type SentFile, sentPack } from '../idtech3/packs.ts'
import { createPlay, type Served } from '../idtech3/play.ts'
import { siteContent as packContent } from '../idtech3/site.ts'
import { BASE_GAME } from './game-folder.ts'
import { HOME } from './launch.ts'
import type { Quake3Mode } from './modes.ts'
import type { Edition, PlayerFiles, Quake3Settings } from './settings.ts'

/** The server the play page joins, as it shows it. */
export type Quake3PlayServer = {
  game: 'quake3'
  mode: Quake3Mode
  name: string
  map: string
  players: number
  slots: number
  port: number
  /** Which of the game's files the server runs on, so the page can say what the demo lacks. */
  edition: Edition
  /** Players bring their own copy of the full game's main pack. */
  ownFiles: boolean
  /** Players need its password to join. The password itself never goes here: all of this is public. */
  locked: boolean
}

/**
 * Where a server's packs are: the host's game folder, the server's engine folder, and the edition it plays. Then whether
 * players get the full game's main one from it.
 */
export type PackSource = { folder: string; root: string; edition: Edition | null } & Pick<Quake3Settings, 'playerFiles'>

const ownOnly = (files: PlayerFiles, edition: Edition): boolean => files === 'own' && edition === 'full'

/**
 * The pack is the full game's main one, by its name or, under another name, by what it holds. File systems that take
 * PAK0.PK3 for pak0.pk3 make the case of the name mean nothing.
 */
const isMainPack = (name: string, tag: string): boolean =>
  name.toLowerCase() === MAIN_PACK.name || tag === MAIN_PACK.sha256

/** The server the play page may join, from Nostalgia Server's snapshot: only while it is online. */
export function playServer({
  state,
  settings,
  edition
}: Pick<SnapshotOf<'quake3'>, 'state' | 'settings' | 'edition'>): Quake3PlayServer | null {
  if (state.status !== 'Online' || !edition) return null
  return {
    game: 'quake3',
    mode: settings.mode,
    name: state.name || settings.name,
    map: state.map || settings.map,
    players: state.players ?? 0,
    slots: state.slots || settings.slots,
    port: settings.port,
    edition,
    ownFiles: ownOnly(settings.playerFiles, edition),
    locked: settings.joinPassword !== ''
  }
}

/**
 * The folders the server reads its packs from: its own in the engine folder (with the engine's game code), then the
 * host's copy of the game.
 */
function packFolders({ folder, root, edition, playerFiles }: PackSource): PackFolders | null {
  if (!edition) return null
  const base = BASE_GAME[edition]
  return {
    base,
    folders: [path.join(root, HOME, base), path.join(folder, base)],
    ...(ownOnly(playerFiles, edition) ? { own: isMainPack } : {})
  }
}

/** The packs a player's game needs to join the server, or null while the server has no game files. */
export async function playFiles(where: PackSource): Promise<PlayFiles | null> {
  const found = packFolders(where)
  return found && listPacks(found)
}

/** The file behind a request for the pack `name`, with its tag: none for one players bring themselves. */
export async function packFile(where: PackSource, name: string): Promise<SentFile | undefined> {
  const found = packFolders(where)
  return found ? sentPack(found, name) : undefined
}

export type Quake3PlayContext = {
  /** The folder of the page's own files. Without one, or with an empty one, the server has no page to play on. */
  page?: string
  /** Where the server's packs are now, and which of them players get. */
  where(): PackSource
  /** The server players can join now, or null while it isn't running. */
  running(): Quake3PlayServer | null
}

const served = ({ where, running }: Omit<Quake3PlayContext, 'page'>): Served => ({
  running,
  files: () => playFiles(where()),
  pack: name => packFile(where(), name)
})

/** The play page's server side for a Quake III Arena server, mounted at its play/. */
export const createQuake3Play = (context: Quake3PlayContext): PlayHost => createPlay(served(context), context.page)

/** What the site's play page gets from the server while it is listed. */
export const siteContent = (context: Omit<Quake3PlayContext, 'page'>): Content => packContent(served(context))
