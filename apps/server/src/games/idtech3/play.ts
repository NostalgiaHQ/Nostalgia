// The server side of a page that plays on an id Tech 3 game's server (web/play.ts mounts it at the server's play/): the
// server as the page shows it (server.json), the packs a player's game needs (files.json) and the packs themselves
// (files/<name>), which the browser keeps. The game's packets go over the WebTransport bridge (main/direct.ts), with a
// ticket from play/connect. The page itself is built apart (apps/play, a folder for each game): this serves its files,
// and an image without them answers 404 for the page, which keeps the Play button away.
import fs from 'node:fs'
import type http from 'node:http'
import path from 'node:path'
import { pipeline } from 'node:stream'
import type { PlayHost } from '../../web/play.ts'
import { partStart, type PlayFiles, type SentFile } from './packs.ts'

/** What a server answers the pages that play on it, as it is now. Each game makes it (games/<id>/play.ts). */
export type Served = {
  /** The server players can join, as the page shows it, or null while it isn't running. */
  running(): object | null
  /** The packs a player's game needs, or null while the server has no game files. */
  files(): Promise<PlayFiles | null>
  /** The pack a request names, unless players bring that one themselves. */
  pack(name: string): Promise<SentFile | undefined>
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
const PACK_TYPE = 'application/octet-stream'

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

/** A file from one byte to another. It is shut also when the player goes away in the middle of it. */
function stream(res: http.ServerResponse, file: string, start: number, end: number): void {
  pipeline(fs.createReadStream(file, { start, end: Math.max(end - 1, 0) }), res, () => {})
}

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
  stream(res, file, 0, size)
}

/** The rest of a pack, for a page whose download broke off: it puts the parts together, and the browser keeps none. */
function sendRest(res: http.ServerResponse, { file, size }: SentFile, start: number): void {
  res.writeHead(200, {
    ...HEADERS,
    'Cache-Control': 'no-store',
    'Content-Type': PACK_TYPE,
    'Content-Length': size - start
  })
  stream(res, file, start, size)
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
  '.woff2': 'font/woff2',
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

/**
 * The play page's server side, mounted at a server's play/. `folder` holds the page's own files: without one, or with an
 * empty one, the server has no page to play on.
 */
export function createPlay({ running, files, pack }: Served, folder?: string): PlayHost {
  const page = folder ? pageFiles(folder) : undefined
  async function answer(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    name: string,
    query: URLSearchParams
  ): Promise<void> {
    if (name === 'server.json') {
      const server = running()
      return server ? json(res, 200, server) : json(res, 503, { error: "The server isn't running." })
    }
    if (name === 'files.json') {
      const packs = await files()
      return packs ? json(res, 200, packs) : json(res, 503, { error: 'The server has no game files.' })
    }
    const own = page?.get(name)
    if (own) return sendFile(req, res, own, own.type, null)
    const sent = name.startsWith('files/') ? await pack(name.slice('files/'.length)) : undefined
    if (!sent) return text(res, 404, 'Not found')
    if (!query.has('at')) return sendFile(req, res, sent, PACK_TYPE, query.get('v'))
    const start = partStart(sent, query)
    if (start === undefined) return text(res, 404, 'Not found')
    sendRest(res, sent, start)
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
