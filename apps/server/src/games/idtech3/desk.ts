// The admins of an id Tech 3 game's server. These games have no plugins, so Nostalgia Server is the admin plugin: the
// game's code in our build says who is here and which admin commands they send, each line after a secret that only the
// two know (AdminDesk.heard), and carries out what is decided here: oa_send, oa_tell, oa_drop, oa_slay and oa_vote. For
// Quake III Arena that code is g_relay.c in our build of ioquake3, which says what each line does. Each game gives its
// own teams and words (DeskGame). Who may do what is packages/protocol/src/admins.ts, as in the GoldSrc games; the file
// is theirs too (admin-entries.ts), and only Nostalgia Server writes it (desk-file.ts).
import {
  BAN_LENGTHS,
  type AdminAction as Deed,
  listLines,
  may,
  mayGrant,
  MODERATOR_BAN,
  type Role as Rank,
  roleLine,
  ROLES
} from '../../../../../packages/protocol/src/admins.ts'
import type { AdminAction, AdminResult, AdminView, Player, Role, Team } from '../../shared/types.ts'
import {
  applyOffline,
  type Entry,
  fields,
  inviteCode,
  longestBan,
  normalCode,
  roles,
  sha256,
  validateAction,
  view
} from '../admin-entries.ts'
import type { TeamInfo } from '../game.ts'

/** Whoever has the server's page, as the players read it. */
const HOST = 'the host'
/** Wrong invite codes a player may try in one visit. */
const CODE_TRIES = 10
/** A browser's secret for this server (apps/web/lib/game/adminKey.ts), and the key the engine makes for itself. */
const BROWSER_KEY = /^[A-Za-z0-9_-]{22}$/
const GAME_KEY = /^[0-9A-F]{32}$/i

/** Where an admin can move a player, with the word the game's `forceteam` has for it. */
export type DeskTeam = TeamInfo & { command: string }

/** What differs from game to game: its name, as the pages have it, its teams, and what its console calls things. */
export type DeskGame<Mode> = {
  name: string
  /** Where an admin can move the players of a server running `mode`. */
  teams(mode: Mode): readonly DeskTeam[]
  /** The console line that starts the match again. */
  newMatch: string
}

/** What the desk needs of the server it is for. */
export type DeskHost<Mode> = {
  /** The saved entries, and their new state. */
  read(): Entry[]
  write(entries: readonly Entry[]): void
  /** The server runs: players can be acted on. */
  running(): boolean
  /** A line for the server's console. */
  send(line: string): void
  log(message: string): void
  mode(): Mode
  map(): string
  maps(): readonly string[]
  /** Throws what keeps the server from that map. */
  changeMap(map: string): void
  /** One bot more, one less or none. Throws when there is no place for another. */
  bots(what: 'add' | 'remove' | 'kick'): void
  /** What the pages show of the admins changed. */
  changed(): void
  now?(): number
  /** Runs something in a while. */
  later?(run: () => void, ms: number): void
}

/** Someone on the server, from when they join until they leave: a new map keeps them. */
type Visit = {
  slot: number
  userid: number
  name: string
  bot: boolean
  /** They play in a browser, on our page. */
  web: boolean
  /** How they are known again, or null for a game that gives no key. */
  key: Pick<Entry, 'match' | 'value'> | null
  /** The role their page was last told. */
  told: Rank
  tries: number
  /** They have loaded the map and have been in the match for a moment. */
  here: boolean
  /** Why they are to go as soon as they are here. */
  leaving?: string
}

/** Who acts: a player with a role, or the host, who may do anything. */
type Actor = { name: string; rank: Rank; host?: true; visit?: Visit }

/** A refusal, in words for whoever asked. */
class Refused extends Error {}

/** Text inside a console line's quotes. */
const quoted = (text: string) => `"${text.replace(/"/g, "'").replace(/[\r\n]/g, ' ')}"`
/**
 * A name as the lines of the game's code have it: a double quote and each byte that isn't printable ASCII are question
 * marks. Every game's code has to write names so, as players are found by them.
 */
const relayed = (name: string) => name.replace(/[^\x20-\x7e]|"/g, '?')

/** From when a player joins until their game surely has a picture, and listens. */
const SETTLES_MS = 1000

const banText = (minutes: number): string =>
  minutes === 0
    ? 'until the ban is lifted'
    : `for ${(BAN_LENGTHS.find(length => length.minutes === minutes)?.label ?? `${minutes} minutes`).toLowerCase()}`

/** How long a ban lasts yet: "3 h left". */
function leftText(until: number, now: number): string {
  const minutes = Math.max(1, Math.ceil((until - now) / 60_000))
  if (minutes < 60) return `${minutes} min left`
  return minutes < 2880 ? `${Math.round(minutes / 60)} h left` : `${Math.round(minutes / 1440)} days left`
}

export type AdminDesk = {
  /** What the game's code starts its lines with (`nostalgia_relay`). */
  secret: string
  /**
   * Takes a line of the server's console that is for it, which is then nobody else's. After the secret, the game's code
   * writes one of these:
   *
   * - `player <slot> <bot: 1 or 0> "<browser's key>" "<game's key>" "<name>"`: they joined, or changed their name.
   * - `begin <slot>`: they are in the game, also on each new map.
   * - `leave <slot>`
   * - `said <slot> <command>`: `admin <code>` or `oa_…`, as they sent it.
   */
  heard(line: string): boolean
  /** A server starts: whoever was on the last one is gone. */
  start(): void
  /** The server's answer to who is on, with what is known of each. */
  roster(players: readonly Player[]): Player[]
  /** The server is on this map now. */
  on(map: string): void
  /** When the entries last changed. */
  changedAt(): number
  view(): AdminView
  /** An action from the server's page. */
  act(input: unknown): AdminResult
}

export function openDesk<Mode>(
  secret: string,
  { name: gameName, teams, newMatch }: DeskGame<Mode>,
  host: DeskHost<Mode>
): AdminDesk {
  const now = () => host.now?.() ?? Date.now()
  const later = host.later ?? ((run: () => void, ms: number) => void setTimeout(run, ms).unref())
  let saved: Entry[] | undefined
  let stamp = 0
  let lastUserid = 0
  let visits = new Map<number, Visit>()
  /** When each map was last played. */
  const played = new Map<string, number>()

  /** The entries that haven't run out. */
  const entries = (): Entry[] => {
    saved = (saved ?? host.read()).filter(({ until }) => !until || until * 1000 > now())
    return saved
  }
  function save(next: Entry[]): void {
    host.write(next)
    saved = next
    stamp = now()
    tellRoles()
    host.changed()
  }
  const nextId = () => Math.max(0, ...entries().map(({ id }) => id)) + 1

  const isTheirs = ({ key }: Visit, entry: Entry) =>
    key !== null && entry.match === key.match && entry.value === key.value
  function rankOf(visit: Visit): Rank {
    const found = entries().find(entry => entry.type === 'admin' && isTheirs(visit, entry))
    return found?.role || 'none'
  }
  /** The ban that keeps a player out. A name bans only games that give no key: anyone may take a name. */
  const banOf = (visit: Visit) =>
    entries().find(
      entry =>
        entry.type === 'ban' &&
        (isTheirs(visit, entry) ||
          (visit.key === null && !visit.bot && entry.match === 'name' && entry.value === visit.name.toLowerCase()))
    )

  const send = (command: string, { slot }: Visit, text?: string) =>
    host.send(`${command} ${slot}${text === undefined ? '' : ` ${quoted(text)}`}`)
  const tell = (visit: Visit, text: string) => send('oa_tell', visit, text)
  /** What an admin did, for everyone and for the server's log. */
  function announce(said: string): void {
    const text = said[0]!.toUpperCase() + said.slice(1)
    host.send(`say ${quoted(text)}`)
    host.log(text)
  }
  /**
   * The game tells everyone "<name> <reason>", and the player's page has the reason alone. A game that is still loading
   * hears nothing and would wait for ever, so its player goes once they are in, or at once when told to go again.
   */
  const drop = (visit: Visit, reason: string) => {
    if (!visit.here && !visit.leaving) {
      visit.leaving = reason
      return
    }
    send('oa_drop', visit, reason)
    host.log(`${visit.name} ${reason}.`)
  }

  function tellRole(visit: Visit): void {
    visit.told = rankOf(visit)
    send('oa_send', visit, roleLine(visit.told))
  }
  /** Each player whose role is another now hears of it. */
  function tellRoles(): void {
    if (!host.running()) return
    for (const visit of visits.values()) {
      const rank = rankOf(visit)
      if (rank === visit.told) continue
      tellRole(visit)
      if (rank === 'none') tell(visit, 'You no longer have a role on this server')
      else
        tell(
          visit,
          `You are ${rank === 'moderator' ? 'a' : 'an'} ${rank} now.${visit.web ? ' Press ~ for the admin menu' : ''}`
        )
    }
  }

  function sendLists(visit: Visit): void {
    const current = host.map()
    const lines = listLines({
      role: rankOf(visit),
      bots: true,
      map: current,
      // The lists count players from 1, as the other games' engine does.
      players: Object.fromEntries(
        Array.from(visits.values(), one => [one.slot + 1, { userid: one.userid, role: rankOf(one), bot: one.bot }])
      ),
      maps: host.maps().map(name => {
        const at = played.get(name)
        return {
          name,
          minutes: name === current ? 0 : at === undefined ? null : Math.max(1, Math.floor((now() - at) / 60_000))
        }
      })
    })
    for (const line of lines) send('oa_send', visit, line)
  }

  function target(userid: number): Visit {
    const visit = [...visits.values()].find(one => one.userid === userid)
    if (!visit) throw new Refused('That player has left.')
    return visit
  }
  function allow(actor: Actor, deed: Deed, visit?: Visit): void {
    if (actor.host) return
    // A role is only taken from someone who has one.
    if (!may(actor.rank, deed, deed === 'revoke' ? 'moderator' : 'none')) {
      throw new Refused("Your role doesn't allow that.")
    }
    if (visit && !may(actor.rank, deed, rankOf(visit))) {
      throw new Refused(deed === 'revoke' ? 'They have no role to take away.' : "Admins don't act on each other.")
    }
  }

  function kick(actor: Actor, userid: number): void {
    const visit = target(userid)
    allow(actor, 'kick', visit)
    drop(visit, `was kicked by ${actor.name}`)
  }

  function ban(actor: Actor, userid: number, minutes: number): void {
    const visit = target(userid)
    allow(actor, 'ban', visit)
    if (visit.bot) throw new Refused("Bots can't be banned. Remove them instead.")
    if (actor.rank === 'moderator' && (minutes === 0 || minutes > MODERATOR_BAN))
      throw new Refused('Moderators ban for a day at most.')
    const known = visit.key ?? { match: 'name' as const, value: visit.name.toLowerCase() }
    save([
      ...entries().filter(
        entry => !(entry.type === 'ban' && entry.match === known.match && entry.value === known.value)
      ),
      {
        type: 'ban',
        id: nextId(),
        role: '',
        ...known,
        secret: '',
        until: minutes ? Math.floor(now() / 1000) + minutes * 60 : 0,
        name: visit.name,
        by: actor.name
      }
    ])
    drop(visit, `was banned by ${actor.name} ${banText(minutes)}`)
  }

  function move(actor: Actor, userid: number, team: Team): void {
    const visit = target(userid)
    allow(actor, 'team', visit)
    const to = teams(host.mode()).find(({ id }) => id === team)
    if (!to) throw new Refused("This mode doesn't have that team.")
    host.send(`forceteam ${visit.slot} ${to.command}`)
    announce(`${actor.name} moved ${visit.name} to the ${to.name.toLowerCase()}.`)
  }

  function give(visit: Visit, role: Role, by: string): void {
    if (visit.bot) throw new Refused("Bots can't be admins.")
    if (!visit.key) throw new Refused(`${visit.name}'s game gives no key to know them again by.`)
    save([
      ...entries().filter(entry => !(entry.type === 'admin' && isTheirs(visit, entry))),
      { type: 'admin', id: nextId(), role, ...visit.key, secret: '', until: 0, name: visit.name, by }
    ])
  }
  function grant(actor: Actor, userid: number, role: Role): void {
    const visit = target(userid)
    allow(actor, 'grant', visit)
    if (!actor.host && !mayGrant(actor.rank, role)) throw new Refused("Your role doesn't allow that.")
    give(visit, role, actor.name)
    announce(`${actor.name} made ${visit.name} ${role === 'moderator' ? 'a' : 'an'} ${role}.`)
  }
  function revoke(actor: Actor, userid: number): void {
    const visit = target(userid)
    allow(actor, 'revoke', visit)
    save(entries().filter(entry => !(entry.type === 'admin' && isTheirs(visit, entry))))
    announce(`${actor.name} took ${visit.name}'s role away.`)
  }

  function redeem(visit: Visit, typed: string): void {
    if (!visit.key) throw new Refused('Your game gives no key to know you again by.')
    if (visit.tries >= CODE_TRIES) throw new Refused('Too many wrong codes. Join again to try more.')
    const value = sha256(normalCode(typed))
    const invite = entries().find(entry => entry.type === 'invite' && entry.value === value)
    if (!invite?.role) {
      visit.tries++
      throw new Refused("That code isn't right, or it has run out.")
    }
    const rank = rankOf(visit)
    if (ROLES.indexOf(rank) >= ROLES.indexOf(invite.role))
      throw new Refused(`You are ${rank === 'moderator' ? 'a' : 'an'} ${rank} already.`)
    const { role, by } = invite
    saved = entries().filter(entry => entry !== invite)
    give(visit, role, by)
    announce(`${visit.name} joined the admins as ${role === 'moderator' ? 'a' : 'an'} ${role}.`)
  }

  function bots(actor: Actor, what: string | undefined): void {
    allow(actor, 'bots')
    if (what !== 'add' && what !== 'remove' && what !== 'kick') return
    try {
      host.bots(what)
    } catch (error) {
      throw new Refused(error instanceof Error ? error.message : String(error))
    }
  }

  /** A command a player sent: `admin <code>`, or one of the command bar's (packages/protocol, adminCommand). */
  function said(visit: Visit, text: string): void {
    const [command, ...args] = text.split(' ').filter(Boolean)
    if (command?.toLowerCase() === 'admin') return redeem(visit, args.join(''))
    const actor: Actor = { name: visit.name, rank: rankOf(visit), visit }
    if (actor.rank === 'none') throw new Refused("You don't have a role on this server.")
    const [first = '', second = ''] = args
    const userid = Number(first)
    switch (command) {
      case 'oa_list':
        return sendLists(visit)
      case 'oa_kick':
        return kick(actor, userid)
      case 'oa_ban': {
        const minutes = /^\d+$/.test(second) ? Number(second) : Number.NaN
        if (!(minutes <= longestBan)) throw new Refused('Ban for up to a year, or until you lift it.')
        return ban(actor, userid, minutes)
      }
      case 'oa_team':
        return move(actor, userid, second as Team)
      case 'oa_slay': {
        const other = target(userid)
        allow(actor, 'slay', other)
        send('oa_slay', other)
        return announce(`${actor.name} slew ${other.name}.`)
      }
      case 'oa_grant': {
        const role = roles.find(one => one === second)
        if (!role) throw new Refused('Choose a role: moderator or admin.')
        return grant(actor, userid, role)
      }
      case 'oa_revoke':
        return revoke(actor, userid)
      case 'oa_map':
        allow(actor, 'map')
        if (!host.maps().includes(first)) throw new Refused("This server doesn't offer that map.")
        host.changeMap(first)
        return announce(`${actor.name} changed the map to ${first}.`)
      case 'oa_vote':
        allow(actor, 'vote')
        if (!host.maps().includes(first)) throw new Refused("This server doesn't offer that map.")
        return host.send(`oa_vote ${visit.slot} ${first}`)
      case 'oa_newgame':
        allow(actor, 'newgame')
        host.send(newMatch)
        return announce(`${actor.name} restarted the match.`)
      case 'oa_bots':
        return bots(actor, first)
      default:
        throw new Refused("This server doesn't know that command.")
    }
  }

  function joined(slot: number, bot: boolean, browser: string, game: string, name: string): void {
    const before = visits.get(slot)
    const visit: Visit = before ?? {
      slot,
      userid: ++lastUserid,
      name,
      bot,
      web: BROWSER_KEY.test(browser),
      key: bot
        ? null
        : BROWSER_KEY.test(browser)
          ? { match: 'key', value: sha256(browser) }
          : GAME_KEY.test(game)
            ? { match: 'id', value: sha256(game.toUpperCase()) }
            : null,
      told: 'none',
      tries: 0,
      here: false
    }
    visit.name = name
    visits.set(slot, visit)
    const found = visit.leaving ? undefined : banOf(visit)
    if (found) drop(visit, `is banned${found.until ? `, ${leftText(found.until * 1000, now())}` : ''}`)
  }

  return {
    secret,
    heard(line) {
      if (!line.startsWith(`${secret} `)) return false
      const rest = line.slice(secret.length + 1)
      const [kind, at = ''] = rest.split(' ', 2)
      if (!/^\d+$/.test(at)) return true
      const slot = Number(at)
      const visit = visits.get(slot)
      if (kind === 'player') {
        const [, , bot, browser, game, name] = fields(rest)
        if (name !== undefined) joined(slot, bot === '1', browser ?? '', game ?? '', name)
      } else if (kind === 'leave') visits.delete(slot)
      else if (kind === 'begin' && visit) {
        if (!visit.here)
          later(() => {
            visit.here = true
            if (visit.leaving && visits.get(slot) === visit) drop(visit, visit.leaving)
          }, SETTLES_MS)
        if (visit.told !== 'none' || rankOf(visit) !== 'none') tellRole(visit)
      } else if (kind === 'said' && visit) {
        try {
          said(visit, rest.slice(`said ${at} `.length))
        } catch (error) {
          tell(visit, error instanceof Error ? error.message : String(error))
        }
      }
      return true
    },
    start() {
      visits = new Map()
    },
    roster(players) {
      // Both are in the order of the slots, and two players may have one name.
      const left = [...visits.values()].sort((a, b) => a.slot - b.slot)
      return players.map(player => {
        const index = left.findIndex(({ name }) => name === relayed(player.name))
        const visit = index < 0 ? undefined : left.splice(index, 1)[0]
        if (!visit) return player
        const rank = rankOf(visit)
        return { ...player, userid: visit.userid, bot: visit.bot, ...(rank === 'none' ? {} : { role: rank }) }
      })
    },
    on: map => void played.set(map, now()),
    changedAt: () => stamp,
    view: () => view(entries()),
    act(input) {
      const action: AdminAction = validateAction(
        input,
        teams(host.mode()).map(({ id }) => id)
      )
      const actor: Actor = { name: HOST, rank: 'owner', host: true }
      let code: string | undefined
      if ('userid' in action && !host.running()) throw Error('Start the server to act on its players.')
      switch (action.kind) {
        case 'kick':
          kick(actor, action.userid)
          break
        case 'ban':
          ban(actor, action.userid, action.minutes)
          break
        case 'team':
          move(actor, action.userid, action.team)
          break
        case 'grant':
          grant(actor, action.userid, action.role)
          break
        case 'revoke':
          revoke(actor, action.userid)
          break
        case 'password':
          throw Error(`${gameName} has no admin passwords. Make an invite code instead.`)
        case 'invite':
          code = inviteCode()
          save(applyOffline(entries(), action, code, now()))
          break
        case 'remove':
          save(applyOffline(entries(), action, '', now()))
      }
      return { ...view(entries()), ...(code ? { code } : {}) }
    }
  }
}
