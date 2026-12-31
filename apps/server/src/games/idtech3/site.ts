// What the site's play page gets from a listed server of an id Tech 3 game, over its direct connection
// (main/direct.ts): the server as the page shows it, the packs a player's game needs, and those packs. The page and the
// engine are the site's own.
import type { Content, Reply } from '../../main/web-content.ts'
import type { Served } from './play.ts'

/**
 * The most of a pack one answer has: the page asks for the next part from where the last one ended. All servers of a
 * host share a few downloads at a time, and a game's largest pack would hold one for minutes, while others' downloads wait
 * and give up.
 */
export const PART = 4 * 1024 * 1024

const MISSING: Reply = { kind: 'missing' }
const json = (body: unknown): Reply => (body ? { kind: 'json', body } : MISSING)

/** `files/<pack>?v=<its tag>&at=<where to start>`. A pack that changed since it was listed is missing. */
async function part(send: Served['pack'], name: string, search: string): Promise<Reply> {
  const query = new URLSearchParams(search)
  const at = /^\d{1,10}$/.test(query.get('at') ?? '') ? Number(query.get('at')) : NaN
  const pack = await send(name)
  if (!pack || pack.tag !== query.get('v') || !(at < pack.size)) return MISSING
  return { kind: 'file', file: pack.file, part: { start: at, end: Math.min(at + PART, pack.size) } }
}

export function siteContent({ running, files, pack }: Served): Content {
  // The packs are read once to know them by. Now, as the server comes online, rather than when its first player waits.
  files().catch((error: unknown) => console.error("The server's game files could not be read:", error))
  async function answer(path: string, search: string): Promise<Reply> {
    let name: string
    try {
      name = decodeURIComponent(path)
    } catch {
      return MISSING
    }
    if (name === 'server.json') return json(running())
    if (!running()) return MISSING
    if (name === 'files.json') return json(await files())
    return name.startsWith('files/') ? part(pack, name.slice('files/'.length), search) : MISSING
  }
  return Object.assign(answer, { close: async () => {} })
}
