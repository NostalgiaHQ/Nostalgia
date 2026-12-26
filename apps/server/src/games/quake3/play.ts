// A Quake III Arena server's side of the page that plays on it (web/play.ts mounts it at the server's play/): the
// server as the page shows it (server.json), the packs a player's game needs (files.json) and the packs themselves
// (files/<name>), which the browser keeps. The game's packets go over the WebTransport bridge (main/direct.ts), with a
// ticket from play/connect. The page itself is another build's; an image without one answers 404 for it.
import fs from 'node:fs'
import type http from 'node:http'
import path from 'node:path'
import type { SnapshotOf } from '../../shared/types.ts'
import type { PlayHost } from '../../web/play.ts'
import { BASE_GAME, editionIn } from './game-folder.ts'
import { HOME } from './launch.ts'
import type { Quake3Mode } from './modes.ts'
import type { Edition } from './settings.ts'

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
}

/** A pack a player's game needs. `tag` changes whenever the file does, so a copy with the same tag is still good. */
export type PlayPack = { name: string; size: number; tag: string }

/** What files.json answers: the packs, and the folder the game reads them from (its `com_basegame`). */
export type PlayFiles = { base: string; packs: PlayPack[] }

/** Where a server's packs are: the host's game folder, and the server's engine folder. */
export type PackFolders = { folder: string; root: string }

/** The server the play page may join, from Frag16 Server's snapshot: only while it is online. */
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
    edition
  }
}

/**
 * A pack's name as a request may give it: one file name, as a host may have named a pack of their own, with no
 * separator and nothing a file system reads as more than a name. So nothing outside the two folders is ever read.
 */
// oxlint-disable-next-line no-control-regex -- it refuses control characters
const PACK_NAME = /^(?!\.)[^/\\\0-\x1f:*?"<>|]{1,60}\.pk3$/i

/**
 * The folders the server reads its packs from, the one it reads first at the front: its own in the engine folder
 * (with the engine's game code), then the host's copy of the game.
 */
function packFolders({ folder, root }: PackFolders): { base: string; folders: string[] } | null {
  const edition = editionIn(folder)
  if (!edition) return null
  const base = BASE_GAME[edition]
  return { base, folders: [path.join(root, HOME, base), path.join(folder, base)] }
}

const tagOf = (stat: fs.Stats): string => `${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}`

/** The pack `name` in the first of `folders` that has it. */
function findPack(folders: readonly string[], name: string): { file: string; stat: fs.Stats } | undefined {
  if (!PACK_NAME.test(name)) return undefined
  for (const folder of folders) {
    const file = path.join(folder, name)
    const stat = fs.statSync(file, { throwIfNoEntry: false })
    if (stat?.isFile()) return { file, stat }
  }
  return undefined
}

/** The packs a player's game needs to join the server: every pack the server itself reads, in the order of their names. */
export function playFiles(where: PackFolders): PlayFiles | null {
  const found = packFolders(where)
  if (!found) return null
  const names = new Set<string>()
  for (const folder of found.folders) {
    let entries: string[]
    try {
      entries = fs.readdirSync(folder)
    } catch {
      continue
    }
    for (const name of entries) if (PACK_NAME.test(name)) names.add(name)
  }
  const packs = [...names].toSorted().flatMap(name => {
    const pack = findPack(found.folders, name)
    return pack ? [{ name, size: pack.stat.size, tag: tagOf(pack.stat) }] : []
  })
  return { base: found.base, packs }
}

/** The file behind a request for the pack `name`, with its tag. */
export function packFile(where: PackFolders, name: string): { file: string; size: number; tag: string } | undefined {
  const found = packFolders(where)
  const pack = found && findPack(found.folders, name)
  return pack ? { file: pack.file, size: pack.stat.size, tag: tagOf(pack.stat) } : undefined
}

// As Frag16 Server's own pages: not framed by other sites, and responses are what they say they are.
const HEADERS: http.OutgoingHttpHeaders = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer'
}
/** A pack asked for by its tag never changes under that address, so the browser keeps it without asking again. */
const KEEP = 'public, max-age=31536000, immutable'
const ASK = 'no-cache'

function send(res: http.ServerResponse, status: number, type: string, body: string): void {
  res.writeHead(status, {
    ...HEADERS,
    'Cache-Control': 'no-store',
    'Content-Type': type,
    'Content-Length': Buffer.byteLength(body)
  })
  res.end(body)
}

const json = (res: http.ServerResponse, status: number, value: unknown) =>
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(value))

const text = (res: http.ServerResponse, status: number, body: string) =>
  send(res, status, 'text/plain; charset=utf-8', body)

/** Sends a pack: nothing but its tag when the browser already has that copy. */
function sendPack(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  pack: { file: string; size: number; tag: string },
  version: string | null
): void {
  const etag = `"${pack.tag}"`
  const headers = { ...HEADERS, ETag: etag, 'Cache-Control': version === pack.tag ? KEEP : ASK }
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers)
    res.end()
    return
  }
  res.writeHead(200, { ...headers, 'Content-Type': 'application/octet-stream', 'Content-Length': pack.size })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  // The length is the one already sent, even if the file grows meanwhile.
  fs.createReadStream(pack.file, { end: Math.max(pack.size - 1, 0) })
    .on('error', () => res.destroy())
    .pipe(res)
}

export type Quake3PlayContext = {
  /** Where the server's packs are now. */
  where(): PackFolders
  /** The server players can join now, or null while it isn't running. */
  running(): Quake3PlayServer | null
}

/** The play page's server side for a Quake III Arena server, mounted at its play/. */
export function createQuake3Play(context: Quake3PlayContext): PlayHost {
  return {
    request(req, res, pathname, query) {
      let name: string
      try {
        name = decodeURIComponent(pathname)
      } catch {
        return text(res, 400, 'Bad path')
      }
      if (name === 'server.json') {
        const server = context.running()
        return server ? json(res, 200, server) : json(res, 503, { error: "The server isn't running." })
      }
      if (name === 'files.json') {
        const files = playFiles(context.where())
        return files ? json(res, 200, files) : json(res, 503, { error: 'The server has no game files.' })
      }
      const pack = name.startsWith('files/') ? packFile(context.where(), name.slice('files/'.length)) : undefined
      if (!pack) return text(res, 404, 'Not found')
      sendPack(req, res, pack, query.get('v'))
    }
  }
}
