// Sends players away from an id Tech 3 game's server when their game can hear it. One that is still loading the map
// hears nothing and would wait for ever, so its player goes once they are in, or at once when told to go again. A bot has
// no game to wait for.

/** From when a player's game has loaded the map until it surely has a picture, and listens. */
const SETTLES_MS = 1000

/** Someone on the server. `userid` is another for each visit. */
type Visitor = { userid: number; bot: boolean }

export type Departures<P extends Visitor> = {
  /** A server starts: whoever was on the last one is gone. */
  start(): void
  /** Their game has loaded the map, which it does on each new one too. */
  began(player: P): void
  /** Sends someone away. */
  drop(player: P, why: string): void
  /** They are to go, or were told to. */
  isLeaving(player: P): boolean
}

export type DeparturesHost<P extends Visitor> = {
  /** Who that is now, or undefined once they have left. */
  find(userid: number): P | undefined
  /** Has the server send them away. */
  send(player: P, why: string): void
  /** Runs something in a while. */
  later?(run: () => void, ms: number): void
}

export function departures<P extends Visitor>({
  find,
  send,
  later = (run, ms) => void setTimeout(run, ms).unref()
}: DeparturesHost<P>): Departures<P> {
  /** Visits whose game listens. */
  let here = new Set<number>()
  /** Visits that are to go, and why. */
  let leaving = new Map<number, string>()
  return {
    start() {
      here = new Set()
      leaving = new Map()
    },
    began({ userid }) {
      if (here.has(userid)) return
      later(() => {
        here.add(userid)
        const player = find(userid)
        const why = leaving.get(userid)
        if (player && why !== undefined) send(player, why)
      }, SETTLES_MS)
    },
    drop(player, why) {
      const { userid, bot } = player
      const again = leaving.has(userid)
      leaving.set(userid, why)
      if (bot || again || here.has(userid)) send(player, why)
    },
    isLeaving: ({ userid }) => leaving.has(userid)
  }
}
