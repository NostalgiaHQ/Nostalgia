// What a server tells frag16.com's play page of itself, as plain data, and each game's answers made from it. The Docker
// image answers in its own process; the desktop app sends the data to its listener's (desktop-play.ts).
import type { PackSource, Quake3PlayServer } from '../games/quake3/play.ts'
import { siteContent } from '../games/quake3/site.ts'
import type { PlayContext, PlayServer } from '../web/play.ts'
import { type Content, directContent } from './web-content.ts'

/** Where a server's answers come from now, and the server players can join, or null while there is none. */
export type SiteState =
  | { game: 'cs16'; folders: Omit<PlayContext, 'running'>; server: PlayServer | null }
  | { game: 'quake3'; where: PackSource; server: Quake3PlayServer | null }

/** A server's answers. `read` says how things stand each time; the game never changes, and nor do its folders. */
export function contentOf(read: () => SiteState): Content {
  const first = read()
  const server = <Game extends SiteState['game']>(game: Game) => {
    const now = read()
    return now.game === game ? (now.server as Extract<SiteState, { game: Game }>['server']) : null
  }
  if (first.game === 'cs16') return directContent({ ...first.folders, running: () => server('cs16') })
  return siteContent({
    where: () => {
      const now = read()
      return now.game === 'quake3' ? now.where : first.where
    },
    running: () => server('quake3')
  })
}
