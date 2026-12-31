// Who a host moves, sends away and keeps out of a Wolfenstein: Enemy Territory server. The game has no admins: nothing in it
// asks for one, so the host does all of this, from the server's page. Who is on comes from the server's lines
// (lines.ts), and the bans are in the file every id Tech 3 game's server has for them (idtech3/desk-file.ts).
import type { AdminAction, AdminResult, AdminView, Team } from '../../shared/types.ts'
import { applyOffline, type Entry, isFor, validateAction, view, withBan } from '../admin-entries.ts'
import { plainText } from '../chat.ts'
import { teamWord } from '../game.ts'
import { departures } from '../idtech3/departures.ts'
import { banText, type DeskHost, leftText } from '../idtech3/desk.ts'
import { bannedAs, type PlayerKey } from '../idtech3/player-key.ts'
import { plainName } from '../idtech3/query.ts'
import { say } from '../idtech3/say.ts'
import type { Client, Clients } from './lines.ts'
import { type EtMode, TEAMS } from './modes.ts'

/** Whoever has the server's page, as a ban names them. */
const HOST = 'the host'

/** What this needs of the server it is for. */
export type BansHost = Pick<
  DeskHost<EtMode>,
  'read' | 'write' | 'running' | 'send' | 'log' | 'changed' | 'now' | 'later'
> & {
  /** Who is on, while the server runs. */
  clients(): Clients
}

export type Bans = {
  /** A server starts: whoever was on the last one is gone. */
  start(): void
  /** Someone joined, or is known by a key from now on. A ban may be theirs. */
  joined(client: Client): void
  /** Whoever is in this slot has loaded the map, which they do on each new one too. */
  began(slot: number): void
  /** When the bans last changed. */
  changedAt(): number
  view(): AdminView
  /** An action from the server's page. */
  act(input: unknown): AdminResult
}

/** A name as the host and the ban have it. */
const shown = ({ name }: Client): string => plainText(plainName(name)) || 'UnnamedPlayer'

/** How a ban knows someone. */
const knownBy = ({ key, name }: Client): PlayerKey => bannedAs(key, plainName(name))

/**
 * A slot as `forceteam` takes it. The game looks for someone called that first, so a zero goes in front of a number that is
 * someone's name.
 */
function slotNumber(clients: Clients, slot: number): string {
  const names = new Set([...clients.values()].map(({ name }) => name))
  let number = String(slot)
  while (names.has(number)) number = `0${number}`
  return number
}

export function openBans(host: BansHost): Bans {
  const now = () => host.now?.() ?? Date.now()
  let saved: Entry[] | undefined
  let stamp = 0

  /** The bans that haven't run out. */
  const bans = (): Entry[] => {
    saved = (saved ?? host.read()).filter(({ type, until }) => type === 'ban' && (!until || until * 1000 > now()))
    return saved
  }
  function save(next: Entry[]): void {
    host.write(next)
    saved = next
    stamp = now()
    host.changed()
  }
  const banOf = (client: Client) => (client.bot ? undefined : bans().find(ban => isFor(ban, knownBy(client))))

  const find = (userid: number) => [...host.clients().values()].find(client => client.userid === userid)
  const { start, drop, isLeaving, began } = departures<Client>({
    find,
    /** -1: any other length, and none at all, bans the player's address, which everyone who plays in a browser shares. */
    send(client, why) {
      host.send(`clientkick ${client.slot} -1`)
      host.log(`${shown(client)} ${why}.`)
    },
    later: host.later
  })
  /** Sends those away who are banned and still on. */
  function turnAway(): void {
    for (const client of host.clients().values()) {
      const ban = isLeaving(client) ? undefined : banOf(client)
      if (ban) drop(client, `is banned${ban.until ? `, ${leftText(ban.until * 1000, now())}` : ''}`)
    }
  }

  function target(userid: number): Client {
    const client = find(userid)
    if (!client) throw Error('That player has left.')
    return client
  }
  function ban(client: Client, minutes: number): void {
    if (client.bot) throw Error("Bots can't be banned. Change their number under Bots.")
    save(withBan(bans(), knownBy(client), { name: shown(client), by: HOST, minutes }, now()))
    drop(client, `was banned by ${HOST} ${banText(minutes)}`)
    // They may be on twice.
    turnAway()
  }
  function move(client: Client, team: Team): void {
    const to = TEAMS.find(({ id }) => id === team)
    if (!to) throw Error("This mode doesn't have that team.")
    host.send(`forceteam ${slotNumber(host.clients(), client.slot)} ${to.command}`)
    const text = `The host moved ${shown(client)} to the ${teamWord(to)}.`
    host.send(say(undefined, text))
    host.log(text)
  }

  return {
    start,
    joined: turnAway,
    began(slot) {
      const client = host.clients().get(slot)
      if (client) began(client)
    },
    changedAt: () => stamp,
    view: () => view(bans()),
    act(input) {
      const action: AdminAction = validateAction(
        input,
        TEAMS.map(({ id }) => id)
      )
      if ('userid' in action && !host.running()) throw Error('Start the server to act on its players.')
      switch (action.kind) {
        case 'kick':
          drop(target(action.userid), `was kicked by ${HOST}`)
          break
        case 'ban':
          ban(target(action.userid), action.minutes)
          break
        case 'team':
          move(target(action.userid), action.team)
          break
        case 'remove':
          save(applyOffline(bans(), action))
          break
        default:
          throw Error('Enemy Territory has no admins. Kick, ban and move its players from this page.')
      }
      return view(bans())
    }
  }
}
