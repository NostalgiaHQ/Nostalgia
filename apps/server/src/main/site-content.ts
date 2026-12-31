// What a server tells the site's play page of itself, as plain data, and each game's answers made from it. The Docker
// image answers in its own process; the desktop app sends the data to its listener's (desktop-play.ts).
import { type GoldSrcGame, MODS, siteMods } from '../../../../packages/protocol/src/gameMods.ts'
import { type PackSource, type Quake3PlayServer, siteContent } from '../games/quake3/play.ts'
import type { PlayContext, PlayServer } from '../web/play.ts'
import { joinCheckIn } from '../../../../packages/protocol/src/joinPassword.ts'
import { createJoinCheck } from './join-check.ts'
import { type Content, directContent, type Reply } from './web-content.ts'

/**
 * Where a server's answers come from now, and the server players can join, or null while there is none. `joinPassword`
 * is for the check alone, and is no part of what the page gets.
 */
export type SiteState = { joinPassword: string } & (
  | { game: GoldSrcGame; folders: Omit<PlayContext, 'running'>; server: PlayServer | null }
  | { game: 'quake3'; where: PackSource; server: Quake3PlayServer | null }
)

/** The server's game is one of GoldSrc's, which all have the same answers. */
export const isGoldSrc = (site: SiteState): site is Extract<SiteState, { game: GoldSrcGame }> =>
  siteMods.some(mod => MODS[mod].game === site.game)

/** `content`, which also answers whether a password is the server's. */
function withJoinCheck(content: Content, password: () => string): Content {
  const check = createJoinCheck(password)
  return Object.assign(
    async (path: string, search: string, address = ''): Promise<Reply> => {
      const typed = joinCheckIn(path, search)
      return typed === undefined ? content(path, search, address) : { kind: 'json', body: check(typed, address) }
    },
    { close: () => content.close() }
  )
}

/** A server's answers. `read` says how things stand each time; the game never changes, and nor do its folders. */
export const contentOf = (read: () => SiteState): Content => withJoinCheck(gameContent(read), () => read().joinPassword)

function gameContent(read: () => SiteState): Content {
  const first = read()
  if (isGoldSrc(first)) {
    const running = () => {
      const now = read()
      return now.game === first.game ? now.server : null
    }
    return directContent({ ...first.folders, running })
  }
  if (first.game === 'quake3') {
    return siteContent({
      where: () => {
        const now = read()
        return now.game === 'quake3' ? now.where : first.where
      },
      running: () => {
        const now = read()
        return now.game === 'quake3' ? now.server : null
      }
    })
  }
  // Every game has its answers above: one without them doesn't compile.
  return first satisfies never
}
