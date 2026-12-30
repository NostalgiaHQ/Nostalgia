import { WEBSITE } from '../../../../packages/protocol/src/website.ts'
import { localAccess } from './local-play.ts'
import type { LocalPlay } from '../../../../packages/protocol/src/webPlay.ts'
import { desktopPlay } from './desktop-play.ts'
import { certificates, rotationDue } from './certificate.ts'
import { contentOf, type SiteState } from './site-content.ts'
import { listenForPlay, type Game } from './direct.ts'
import { listenOnGamePort, type GamePortHandlers } from './game-port.ts'
import { DEFAULT_SERVICES_PORT, PORT_MAX, PORT_MIN } from '../shared/ports.ts'

export function servicesPort(raw = process.env.NOSTALGIA_SERVICES_PORT) {
  const port = Number(raw ?? DEFAULT_SERVICES_PORT)
  if (!Number.isInteger(port) || port < PORT_MIN || port > PORT_MAX) throw Error('Invalid NOSTALGIA_SERVICES_PORT')
  return port
}

/** The address that takes connections from everywhere. */
const EVERYWHERE = '0.0.0.0'

/** A server on the listener: what the site's page may have of it, where it may have anything. */
type Served = Game & { site?: () => SiteState }

/**
 * One TCP endpoint and one HTTP/3 endpoint for all the servers of a host. Only registered games accept public web play.
 * `desktop` is the folder of the desktop app's listener, which runs HTTP/3 in a process of its own.
 */
export function createServices(port: number, registry?: string, desktop?: string) {
  const origin =
    registry && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(registry) ? new URL(registry).origin : WEBSITE
  const routes = new Map<number, GamePortHandlers>()
  /** Servers only this computer reaches: the shared listener may take connections from everywhere for another. */
  const own = new Set<number>()
  const games = new Map<number, Served>()
  const changes = new Map<number, () => void>()
  let keys: Awaited<ReturnType<typeof certificates>> | undefined
  let tcp: Awaited<ReturnType<typeof listenOnGamePort>> | undefined
  let udp: (Awaited<ReturnType<typeof listenForPlay>> & { update?: () => void }) | undefined
  /** The address both listen on: every server's that is here, or everywhere as soon as one needs that. */
  let bound: string | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let pending = Promise.resolve()
  function schedule<T>(job: () => Promise<T>) {
    const result = pending.then(job)
    pending = result.then(
      () => {},
      () => {}
    )
    return result
  }
  const sites = () => [...games].flatMap(([gamePort, { site }]) => (site ? [{ gamePort, site: site() }] : []))
  async function refresh() {
    if (!games.size || !bound) return
    const now = Date.now()
    if (udp?.alive && keys && !rotationDue(keys.current, udp.active, now)) return udp.update?.()
    const previous = udp
    try {
      if (!keys || rotationDue(keys.current, udp?.active ?? 0, now)) keys = await certificates(now, keys?.next)
      udp = undefined
      await previous?.close()
      udp = desktop
        ? await desktopPlay(desktop, port, bound, origin, sites, keys.current)
        : await listenForPlay(port, bound, origin, games, keys.current)
    } catch (error) {
      console.error(`Web play unavailable on UDP ${port}, retrying in one minute.`, error)
    }
    if (previous !== udp) for (const notify of changes.values()) notify()
  }
  async function closeTcp() {
    const server = tcp
    tcp = undefined
    if (!server) return
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
  /** Listens at `host` too: a server the network reaches may come after one that only this computer does. */
  async function widen(host: string) {
    if (bound === undefined || (host === EVERYWHERE && bound !== EVERYWHERE)) {
      bound = host
      await closeTcp()
      const previous = udp
      udp = undefined
      await previous?.close()
    }
    tcp ??= await listenOnGamePort(port, routes, bound, gamePort => own.has(gamePort))
  }
  function available(gamePort: number) {
    return !!udp?.alive && games.has(gamePort)
  }
  function registration(gamePort: number) {
    return {
      servicePort: port,
      fingerprints: udp?.alive && games.get(gamePort)?.site ? keys?.fingerprints : undefined
    }
  }
  function localPlay(gamePort: number, origin: string): LocalPlay | undefined {
    const game = games.get(gamePort)
    if (!udp?.alive || !keys || !game?.local) return
    const ticket = game.local.issue(origin)
    if (ticket) return { gamePort, servicePort: port, fingerprints: keys.fingerprints, ticket }
  }
  function attach(
    gamePort: number,
    host: string,
    handlers: GamePortHandlers,
    /** What the site's play page may have of this game. */
    site: (() => SiteState) | undefined,
    changed: () => void,
    dockerPlay = false
  ) {
    return schedule(async () => {
      if (routes.has(gamePort)) throw Error('Game port already in use')
      await widen(host)
      routes.set(gamePort, handlers)
      if (host !== EVERYWHERE) own.add(gamePort)
      if (site || dockerPlay) {
        try {
          games.set(gamePort, {
            site,
            content: site && !desktop ? contentOf(site) : undefined,
            local: dockerPlay ? localAccess() : undefined,
            sessions: new Set()
          })
          // Existing games need fresh pins. This game registers once attach returns.
          await refresh()
          changes.set(gamePort, changed)
          timer ??= setInterval(() => void schedule(refresh), 60000).unref()
        } catch (error) {
          console.error('Could not load web play content', error)
        }
      } else await refresh()
    })
  }
  function detach(gamePort: number) {
    return schedule(async () => {
      routes.delete(gamePort)
      own.delete(gamePort)
      changes.delete(gamePort)
      const game = games.get(gamePort)
      games.delete(gamePort)
      udp?.update?.()
      if (game) for (const session of game.sessions) session.close()
      await game?.content?.close()
      if (!games.size) {
        clearInterval(timer)
        timer = undefined
        await udp?.close()
        udp = undefined
      }
      if (!routes.size) {
        await closeTcp()
        bound = undefined
      }
    })
  }
  return { port, attach, detach, available, registration, localPlay, finished: () => pending }
}
