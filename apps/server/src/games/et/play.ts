// A Wolfenstein: Enemy Territory server as a page that plays on it needs it: the server as the page shows it, and the packs
// a player's game needs, which are all the server has. What answers the page is every id Tech 3 game's: idtech3/play.ts at
// the server's own play/, and idtech3/site.ts for the site.
import path from 'node:path'
import type { Content } from '../../main/web-content.ts'
import type { SnapshotOf } from '../../shared/types.ts'
import type { PlayHost } from '../../web/play.ts'
import { listPacks, type PackFolders, sentPack } from '../idtech3/packs.ts'
import { createPlay, type Served } from '../idtech3/play.ts'
import { siteContent as packContent } from '../idtech3/site.ts'
import { modFolder } from './engine.ts'
import { BASE_GAME, hasGameData } from './game-folder.ts'
import type { EtMode } from './modes.ts'

/** The server the play page joins, as it shows it. */
export type EtPlayServer = {
  game: 'et'
  mode: EtMode
  name: string
  map: string
  players: number
  slots: number
  port: number
  /** Players need its password to join. The password itself never goes here: all of this is public. */
  locked: boolean
}

/** Where a server's packs are: the host's game folder, and the server's engine folder. */
export type EtPackSource = { folder: string; root: string }

/** The server the play page may join, from Nostalgia Server's snapshot: only while it is online. */
export function playServer({ state, settings }: Pick<SnapshotOf<'et'>, 'state' | 'settings'>): EtPlayServer | null {
  if (state.status !== 'Online') return null
  return {
    game: 'et',
    mode: settings.mode,
    name: state.name || settings.name,
    map: state.map || settings.map,
    players: state.players ?? 0,
    slots: state.slots || settings.slots,
    port: settings.port,
    locked: settings.joinPassword !== ''
  }
}

/** The folders the server reads its packs from: its own, with the engine's pack, then the host's copy of the game. */
const packFolders = ({ folder, root }: EtPackSource): PackFolders | null =>
  hasGameData(folder) ? { base: BASE_GAME, folders: [modFolder(root), path.join(folder, BASE_GAME)] } : null

export type EtPlayContext = {
  /** The folder of the page's own files. Without one, or with an empty one, the server has no page to play on. */
  page?: string
  /** Where the server's packs are now. */
  where(): EtPackSource
  /** The server players can join now, or null while it isn't running. */
  running(): EtPlayServer | null
}

const served = ({ where, running }: Omit<EtPlayContext, 'page'>): Served => ({
  running,
  files: async () => {
    const found = packFolders(where())
    return found && listPacks(found)
  },
  pack: async name => {
    const found = packFolders(where())
    return found ? sentPack(found, name) : undefined
  }
})

/** The play page's server side for a Wolfenstein: Enemy Territory server, mounted at its play/. */
export const createEtPlay = (context: EtPlayContext): PlayHost => createPlay(served(context), context.page)

/** What the site's play page gets from the server while it is listed. */
export const siteContent = (context: Omit<EtPlayContext, 'page'>): Content => packContent(served(context))
