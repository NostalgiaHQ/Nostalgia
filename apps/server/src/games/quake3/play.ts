// A Quake III Arena server's side of the page that plays on it (web/play.ts mounts it at the server's play/): the
// server as the page shows it (server.json), the packs a player's game needs (files.json) and the packs themselves
// (files/<name>), which the browser keeps. The game's packets go over the WebTransport bridge (main/direct.ts), with a
// ticket from play/connect. The page itself is built apart (apps/play, its quake3 folder): this serves its files, and an
// image without them answers 404 for the page, which keeps the Play button away.
import fs from 'node:fs'
import type http from 'node:http'
import path from 'node:path'
import { MAIN_PACK } from '../../../../../packages/protocol/src/quake3Files.ts'
import type { SnapshotOf } from '../../shared/types.ts'
import type { PlayHost } from '../../web/play.ts'
import { BASE_GAME } from './game-folder.ts'
import { HOME } from './launch.ts'
import type { Quake3Mode } from './modes.ts'
import { packTag } from './pack-tags.ts'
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

/** A pack a player's game needs. `tag` is its SHA-256: a copy with the same one is the same pack, whichever server sent it. */
export type PlayPack = {
  name: string
  size: number
  tag: string
  /** The server doesn't send it: the player's own copy has to have this tag. */
  own?: true
}

/** What files.json answers: the packs, and the folder the game reads them from (its `com_basegame`). */
export type PlayFiles = { base: string; packs: PlayPack[] }

/** Where a server's packs are: the host's game folder, the server's engine folder, and the edition it plays. */
export type PackFolders = { folder: string; root: string; edition: Edition | null }

/** A server's packs, and whether players get the full game's main one from it. */
export type PackSource = PackFolders & Pick<Quake3Settings, 'playerFiles'>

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
 * A pack's name as a request may give it: one file name, as a host may have named a pack of their own, with no
 * separator and nothing a file system reads as more than a name. So nothing outside the two folders is ever read.
 */
// oxlint-disable-next-line no-control-regex -- it refuses control characters
const PACK_NAME = /^(?!\.)[^/\\\0-\x1f:*?"<>|]{1,60}\.pk3$/i

/**
 * The folders the server reads its packs from, the one it reads first at the front: its own in the engine folder
 * (with the engine's game code), then the host's copy of the game.
 */
function packFolders({
  folder,
  root,
  edition,
  playerFiles
}: PackSource): { base: string; folders: string[]; ownOnly: boolean } | null {
  if (!edition) return null
  const base = BASE_GAME[edition]
  return {
    base,
    folders: [path.join(root, HOME, base), path.join(folder, base)],
    ownOnly: ownOnly(playerFiles, edition)
  }
}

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

/** A file to send, with what changes when its contents do. */
type SentFile = { file: string; size: number; tag: string }

/** The packs a player's game needs to join the server: every pack the server itself reads, in the order of their names. */
export async function playFiles(where: PackSource): Promise<PlayFiles | null> {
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
  const packs: PlayPack[] = []
  // One after another: together they would take the disk from the games that run.
  for (const name of [...names].toSorted()) {
    const pack = findPack(found.folders, name)
    if (!pack) continue
    const tag = await packTag(pack.file, pack.stat)
    packs.push({ name, size: pack.stat.size, tag, ...(found.ownOnly && isMainPack(name, tag) ? { own: true } : {}) })
  }
  return { base: found.base, packs }
}

/** The file behind a request for the pack `name`, with its tag: none for one players bring themselves. */
export async function packFile(where: PackSource, name: string): Promise<SentFile | undefined> {
  const found = packFolders(where)
  const pack = found && findPack(found.folders, name)
  if (!pack) return undefined
  const tag = await packTag(pack.file, pack.stat)
  return found.ownOnly && isMainPack(name, tag) ? undefined : { file: pack.file, size: pack.stat.size, tag }
}

// As Nostalgia Server's own pages: not framed by other sites, and responses are what they say they are.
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

/** Sends a file: nothing but its tag when the browser already has that copy. */
function sendFile(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  { file, size, tag }: SentFile,
  type: string,
  version: string | null
): void {
  const etag = `"${tag}"`
  const headers = { ...HEADERS, ETag: etag, 'Cache-Control': version === tag ? KEEP : ASK }
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers)
    res.end()
    return
  }
  res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': size })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  // The length is the one already sent, even if the file grows meanwhile.
  fs.createReadStream(file, { end: Math.max(size - 1, 0) })
    .on('error', () => res.destroy())
    .pipe(res)
}

/** The page's own files are the browser's to ask about each time, so their size and time are enough to know them by. */
const tagOf = (stat: fs.Stats): string => `${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}`

/** What the page is made of. A file of any other kind in its folder is not served. */
const PAGE_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  // The browser compiles the engine as it arrives only with this type.
  '.wasm': 'application/wasm'
}

type PageFile = SentFile & { type: string }

/**
 * The page's files by their path under play/, with the page itself at ''. They are listed once and only those are
 * served, so no request reaches the file system by a path of its own.
 */
export function pageFiles(dir: string): ReadonlyMap<string, PageFile> {
  const files = new Map<string, PageFile>()
  if (!fs.existsSync(path.join(dir, 'index.html'))) return files
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    const type = PAGE_TYPES[path.extname(entry.name)]
    if (!entry.isFile() || !type) continue
    const file = path.join(entry.parentPath, entry.name)
    const stat = fs.statSync(file)
    const name = path.relative(dir, file).split(path.sep).join('/')
    files.set(name === 'index.html' ? '' : name, { file, size: stat.size, tag: tagOf(stat), type })
  }
  return files
}

export type Quake3PlayContext = {
  /** The folder of the page's own files. Without one, or with an empty one, the server has no page to play on. */
  page?: string
  /** Where the server's packs are now, and which of them players get. */
  where(): PackSource
  /** The server players can join now, or null while it isn't running. */
  running(): Quake3PlayServer | null
}

/** The play page's server side for a Quake III Arena server, mounted at its play/. */
export function createQuake3Play(context: Quake3PlayContext): PlayHost {
  const page = context.page ? pageFiles(context.page) : undefined
  async function answer(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    name: string,
    query: URLSearchParams
  ): Promise<void> {
    if (name === 'server.json') {
      const server = context.running()
      return server ? json(res, 200, server) : json(res, 503, { error: "The server isn't running." })
    }
    if (name === 'files.json') {
      const files = await playFiles(context.where())
      return files ? json(res, 200, files) : json(res, 503, { error: 'The server has no game files.' })
    }
    const own = page?.get(name)
    if (own) return sendFile(req, res, own, own.type, null)
    const pack = name.startsWith('files/') ? await packFile(context.where(), name.slice('files/'.length)) : undefined
    if (!pack) return text(res, 404, 'Not found')
    sendFile(req, res, pack, 'application/octet-stream', query.get('v'))
  }
  return {
    request(req, res, pathname, query) {
      let name: string
      try {
        name = decodeURIComponent(pathname)
      } catch {
        return text(res, 400, 'Bad path')
      }
      answer(req, res, name, query).catch((error: unknown) => {
        console.error("A player's game file could not be read:", error)
        if (!res.headersSent) text(res, 500, 'The file could not be read')
        else res.destroy()
      })
    }
  }
}
