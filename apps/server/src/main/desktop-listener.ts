import type { PlayNews, PlaySites, StartPlay } from './desktop-play.ts'
import { type Game, listenForPlay } from './direct.ts'
import { bridgeFile, ownAddresses } from '../games/goldsrc/local-host.ts'
import path from 'node:path'
import { contentOf, isGoldSrc, type SiteState } from './site-content.ts'

/** The servers on the listener, by game port. */
const games = new Map<number, Game>()
/** What each says of itself now. */
const states = new Map<number, SiteState>()

function add(gamePort: number, site: SiteState): void {
  states.set(gamePort, site)
  games.set(gamePort, {
    content: contentOf(() => states.get(gamePort) ?? site),
    sessions: new Set(),
    // The GoldSrc games' admin plugin takes players on this computer for the host, unless they came through here.
    ...(isGoldSrc(site)
      ? {
          own: () => ownAddresses(),
          link: bridgeFile(path.join(site.folders.server, 'addons', 'amxmodx', 'data'))
        }
      : {})
  })
}

function remove(gamePort: number): void {
  const game = games.get(gamePort)
  games.delete(gamePort)
  states.delete(gamePort)
  for (const session of game?.sessions ?? []) session.close()
  void game?.content?.close()
}

/** Follows the app's servers: those that went, those that came, and what the others say now. */
function follow(sites: PlaySites): void {
  const now = new Set(sites.map(({ gamePort }) => gamePort))
  for (const gamePort of games.keys()) if (!now.has(gamePort)) remove(gamePort)
  for (const { gamePort, site } of sites) {
    if (states.get(gamePort)?.game === site.game) states.set(gamePort, site)
    else {
      remove(gamePort)
      add(gamePort, site)
    }
  }
}

// If the UI exits unexpectedly, the listener must never outlive it.
process.once('disconnect', () => process.exit(0))
process.once('message', async ({ port, host, origin, identity, sites }: StartPlay) => {
  follow(sites)
  process.on('message', (news: PlayNews) => follow(news.sites))
  try {
    await listenForPlay(port, host, origin, games, identity, count => process.send?.(count))
    process.send?.('ready')
  } catch (error) {
    console.error('Cannot start WebTransport', error)
    process.exit(1)
  }
})
