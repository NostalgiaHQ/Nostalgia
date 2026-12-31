// The packs a player's game needs to join an id Tech 3 game's server: every pack the server itself reads, known by what
// it holds (pack-tags.ts). play.ts and site.ts send them. Which folders a server reads is its game's to say. A player's
// game keeps each pack in a folder of the same name as the server's.
import fs from 'node:fs'
import path from 'node:path'
import { packTag } from './pack-tags.ts'

/** A pack a player's game needs. `tag` is its SHA-256: a copy with the same one is the same pack, whichever server sent it. */
export type PlayPack = {
  name: string
  size: number
  tag: string
  /** The server doesn't send it: the player's own copy has to have this tag. */
  own?: true
  /** The folder it goes in, when that isn't the game's own. */
  folder?: string
}

/** What files.json answers: the packs, and the game's own folder (Quake III Arena's baseq3), where most go. */
export type PlayFiles = { base: string; packs: PlayPack[] }

/** Where a server's packs are. */
export type PackFolders = {
  /** The name of the game's own folder. */
  base: string
  /**
   * The folders the server reads its packs from, the one it reads first at the front. Each is called `base`, or by
   * another name where a game keeps our engine's packs apart. Players ask for a pack by its name alone, so of two with
   * the same one they get the first.
   */
  folders: readonly string[]
  /** Whether players bring this pack themselves, for a game whose files aren't all free. */
  own?(name: string, tag: string): boolean
}

/** A file to send, with what changes when its contents do. */
export type SentFile = { file: string; size: number; tag: string }

/**
 * Where a request for a pack starts in it: `?v=<its tag>&at=<byte>`. None for a pack that changed since it was listed, and
 * for a place that isn't in it.
 */
export function partStart({ size, tag }: SentFile, query: URLSearchParams): number | undefined {
  const at = query.get('at') ?? ''
  return query.get('v') === tag && /^\d{1,10}$/.test(at) && Number(at) < size ? Number(at) : undefined
}

/**
 * A pack's name as a request may give it: one file name, as a host may have named a pack of their own, with no
 * separator and nothing a file system reads as more than a name. So nothing outside the server's folders is ever read.
 */
// oxlint-disable-next-line no-control-regex -- it refuses control characters
const PACK_NAME = /^(?!\.)[^/\\\0-\x1f:*?"<>|]{1,60}\.pk3$/i

/** The pack `name` in the first of `folders` that has it. */
function findPack(
  folders: readonly string[],
  name: string
): { folder: string; file: string; stat: fs.Stats } | undefined {
  if (!PACK_NAME.test(name)) return undefined
  for (const folder of folders) {
    const file = path.join(folder, name)
    const stat = fs.statSync(file, { throwIfNoEntry: false })
    if (stat?.isFile()) return { folder: path.basename(folder), file, stat }
  }
  return undefined
}

/** The packs of a server's folders, in the order of their names. */
export async function listPacks({ base, folders, own }: PackFolders): Promise<PlayFiles> {
  const names = new Set<string>()
  for (const folder of folders) {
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
    const pack = findPack(folders, name)
    if (!pack) continue
    const tag = await packTag(pack.file, pack.stat)
    packs.push({
      name,
      size: pack.stat.size,
      tag,
      ...(own?.(name, tag) ? { own: true } : {}),
      ...(pack.folder === base ? {} : { folder: pack.folder })
    })
  }
  return { base, packs }
}

/** The file behind a request for the pack `name`, with its tag: none for one players bring themselves. */
export async function sentPack({ folders, own }: PackFolders, name: string): Promise<SentFile | undefined> {
  const pack = findPack(folders, name)
  if (!pack) return undefined
  const tag = await packTag(pack.file, pack.stat)
  return own?.(name, tag) ? undefined : { file: pack.file, size: pack.stat.size, tag }
}
