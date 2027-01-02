// What Wolfenstein: Enemy Territory does for a server while it runs: what its lines mean for who is on, the console lines
// that apply settings saved meanwhile, and the maps it changes to. The driver passes these to main/server.ts, which runs
// the process and asks.
import type { Player, ServerState } from '../../shared/types.ts'
import type { GameRun, RunTools } from '../driver.ts'
import { plainName } from '../idtech3/query.ts'
import type { AdminDesk } from '../idtech3/desk.ts'
import { type Seen, sinceSeen } from '../idtech3/roster.ts'
import { READ_PASSWORD } from '../password-file.ts'
import type { Due } from '../rotation.ts'
import { type BotNotes, fill } from './bots.ts'
import { NEW_MAP } from './chat.ts'
import { modFolder } from './engine.ts'
import { checkData } from './game-folder.ts'
import type { EtLaunch } from './launch.ts'
import { follow, newRoster } from './lines.ts'
import { ALL_MAPS, matchMinutes } from './maps.ts'
import { checkOwnMap } from './own-maps.ts'
import { changedLines } from './server-config.ts'
import type { EtSettings } from './settings.ts'

/** What Enemy Territory remembers about a running server. */
export type EtNotes = BotNotes &
  Seen & {
    /** Who its admins are and what they do. */
    desk?: AdminDesk
    /**
     * What the game was told to do once the match is over. Nobody knows as a map loads: the game then forgets it, or
     * after a passed vote for a map keeps what it had.
     */
    next?: string
    /** When the last match on this map was over. */
    matchOver?: number
  }

export type EtRun = GameRun<EtSettings, EtNotes>

export function begin({ desk }: Pick<EtLaunch, 'args' | 'desk'>): EtNotes {
  desk?.start()
  return { ...newRoster(), seen: new Map(), desk }
}

/** What the game does after a match unless it is told something else: the same map again. */
const AGAIN = 'map_restart 0'
const nextLine = (command: string): string => `set nextmap "${command}"`

/** The game was told of a next map, which comes when the match under way is over. */
const leaves = ({ next }: Pick<EtNotes, 'next'>): boolean => next !== undefined && next !== AGAIN

const OVER = /^Exit: /
/** The answer to a command that only this sends. */
const CLEARED = 'Cleared all temporary bans.'

/** Takes a line of the server's. True keeps it out of the log: nobody may read it, or it is only an answer to this. */
export function heard(run: EtRun, line: string, now = Date.now()): boolean {
  const { notes } = run
  if (notes.desk?.heard(line)) return true
  const { hidden, left } = follow(notes, line)
  // The game bans the address of someone it sends away itself, as after a passed vote. Everyone who plays in a browser
  // has the same one.
  if (left !== undefined) run.link?.send('cleartempbans')
  if (line === NEW_MAP) {
    notes.next = undefined
    notes.matchOver = undefined
  } else if (OVER.test(line)) {
    notes.matchOver = now
    if (leaves(notes)) run.link?.send(`say Next map: ${notes.next?.replace('map ', '')}.`)
  }
  return hidden || line === CLEARED
}

/**
 * The name, the password and the rules reach a running server at once, a new time limit from the next match on, and the
 * bots as it next answers (online).
 */
export function configure(run: EtRun, next: EtSettings, rotationChanged: boolean): string[] {
  const lines = changedLines(run.settings, next)
  if (run.settings.joinPassword !== next.joinPassword) lines.push(READ_PASSWORD)
  // A rotation that goes on tells the game by itself (rotate).
  if (rotationChanged && !next.rotate && run.notes.next !== AGAIN) {
    run.notes.next = AGAIN
    lines.push(nextLine(AGAIN))
  }
  if (JSON.stringify(run.settings.bots) !== JSON.stringify(next.bots)) run.notes.asked = undefined
  return lines
}

/** Throws what keeps a running server from changing to `map`. */
function checkMap({ settings, root }: Pick<EtRun, 'settings' | 'root'>, map: string): void {
  checkData(settings.folder)
  if (root) checkOwnMap(modFolder(root), map)
}

/**
 * The map goes in by way of what the game does after a match. A `map` sent to the remote console itself has everything the
 * server prints as it loads for its answer, each line cut short.
 */
export function changeMap(run: EtRun, map: string): string {
  if (!ALL_MAPS.includes(map)) throw Error('Choose a map this server offers.')
  checkMap(run, map)
  run.notes.next = `map ${map}`
  run.link?.send(nextLine(run.notes.next))
  return 'vstr nextmap'
}

export const commands = (): string[] => ['status', 'serverinfo']

/**
 * A name to compare: the status answer and the console don't have letters beyond ASCII the same way, and only one of them
 * has every space.
 */
const comparable = (name: string): string =>
  plainName(name)
    .replace(/\s/g, '')
    .replace(/[^\x21-\x7e]+/g, '?') || 'UnnamedPlayer'

/**
 * The status answer's players with what the server's lines said of each. The answer has no slots, and takes everyone with
 * no ping for a bot, as someone who plays in a browser on this computer has none. Both are in the order of the slots, and two
 * may have one name.
 */
function known({ clients, desk }: Pick<EtNotes, 'clients' | 'desk'>, players: readonly Player[]): Player[] {
  const left = [...clients.values()].sort((a, b) => a.slot - b.slot)
  return players.map(player => {
    const index = left.findIndex(({ name }) => comparable(name) === comparable(player.name))
    const client = index < 0 ? undefined : left.splice(index, 1)[0]
    if (!client) return player
    const { name, userid, bot, slot } = client
    return { ...player, name: plainName(name), userid, bot, ...desk?.at(slot) }
  })
}

/** The players as the server's lines have them. Bots come and go here, as the server has just answered. */
export function online(run: EtRun, players: Player[] | undefined, now = Date.now()): Partial<ServerState> {
  const { notes } = run
  for (const line of fill(run)) run.link?.send(line)
  if (run.map) notes.desk?.on(run.map)
  const roster = known(notes, sinceSeen(notes, players ?? [], now))
  return {
    roster,
    // The match that is on is the last one here, and nobody knows when it is over.
    ...(leaves(notes) ? { until: undefined } : {}),
    ...(players ? { bots: roster.filter(({ bot }) => bot).length } : {}),
    ...(notes.desk ? { adminsChanged: notes.desk.changedAt() } : {})
  }
}

/**
 * Carries out the rotation without cutting a match short. A map stays for as many whole matches as come closest to its
 * minutes: when the one under way is the last, the game is told where to go after it. Only a server nobody plays on
 * changes by the clock.
 */
export function rotate(run: EtRun, { next, until }: Due, tools: RunTools, now = Date.now()): void {
  const { notes, settings } = run
  try {
    if (now >= until && [...notes.clients.values()].every(({ bot }) => bot)) return tools.changeMap(next)
    const length = matchMinutes(run.map ?? settings.map, settings.rules.minutes) * 60_000
    const started = Math.max(run.mapSince ?? now, notes.matchOver ?? 0)
    // One more match would go on past the map's time for longer than half of it.
    const last = started + 1.5 * length >= until
    const then = last ? `map ${next}` : AGAIN
    // Told once on each map, also that it is to stay: a vote may have left it another map to go to.
    if (notes.next === then) return
    if (last) checkMap(run, next)
    notes.next = then
    run.link?.send(nextLine(then))
  } catch (error) {
    tools.log(error instanceof Error ? error.message : String(error), 'error')
    // The map that can't be changed to gets its time again, so the log isn't filled with the same failure.
    run.mapSince = now
  }
}
