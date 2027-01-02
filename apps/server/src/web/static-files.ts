// Sends a page's own files, for the control page and every play page: compressed when the build left a compressed copy
// beside the file, and nothing but "not changed" when the browser already has it.
import fs from 'node:fs'
import type http from 'node:http'
import { pipeline } from 'node:stream'

/** What a file's compressed copy is called: its own name with this after it (gzip-copies.ts writes them). */
export const GZIPPED = '.gz'

/** Whether the browser takes gzip, by its Accept-Encoding. Only gzip: browsers take brotli from HTTPS pages alone. */
export const takesGzip = (accepted: string | string[] | undefined): boolean =>
  String(accepted ?? '')
    .split(',')
    .map(coding => coding.split(';').map(part => part.trim().toLowerCase()))
    .some(([name, ...options]) => name === 'gzip' && !options.some(option => /^q=0(\.0*)?$/.test(option)))

/** A file is known by its size and time: each build writes it again. */
const tagOf = (stat: fs.Stats): string => `${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}`

const statOf = (file: string): fs.Stats | undefined => {
  const stat = fs.statSync(file, { throwIfNoEntry: false })
  return stat?.isFile() ? stat : undefined
}

/**
 * Answers a GET or HEAD request with the file, whose browser copy is asked about each time unless `headers` say
 * otherwise. False, and nothing sent, when there is no such file.
 */
export function sendStatic(
  req: Pick<http.IncomingMessage, 'method' | 'headers'>,
  res: http.ServerResponse,
  file: string,
  type: string,
  headers: http.OutgoingHttpHeaders = {}
): boolean {
  const plain = statOf(file)
  if (!plain) return false
  const copy = statOf(file + GZIPPED)
  const small = copy && takesGzip(req.headers['accept-encoding']) ? copy : undefined
  // Each form has a tag of its own: a proxy on the way may keep both.
  const etag = `"${tagOf(plain)}${small ? '-gz' : ''}"`
  const answer = {
    'Cache-Control': 'no-cache',
    ...headers,
    ETag: etag,
    ...(copy ? { Vary: 'Accept-Encoding' } : {})
  }
  // A proxy that changes an answer on the way marks its tag as weak (W/).
  const known = String(req.headers['if-none-match'] ?? '').split(',')
  if (known.some(tag => tag.trim().replace(/^W\//, '') === etag)) {
    res.writeHead(304, answer)
    res.end()
    return true
  }
  const { size } = small ?? plain
  res.writeHead(200, {
    ...answer,
    'Content-Type': type,
    'Content-Length': size,
    ...(small ? { 'Content-Encoding': 'gzip' } : {})
  })
  if (req.method === 'HEAD' || size === 0) res.end()
  // The length is the one already sent. The file is shut also when the browser goes away in the middle of it.
  else pipeline(fs.createReadStream(small ? file + GZIPPED : file, { end: size - 1 }), res, () => {})
  return true
}
