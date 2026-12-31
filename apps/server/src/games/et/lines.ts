// The lines a Wolfenstein: Enemy Territory server prints: without the time in front, which of them nobody may read, and
// who is on by them. As someone joins, and at each change of theirs, the game prints two:
//
//   Userinfo: \name\Rasa\password\…\cl_guid\…\ip\192.0.2.7:27961
//   ClientUserinfoChanged: 3 n\Rasa\t\2\…
//
// The first has everything their game sent: the password they typed, the key they are known by, their address. No setting
// turns it off, so it is hidden here, before it reaches a page or a log. The second says whose it was.
import { type PlayerKey, playerKey } from '../idtech3/player-key.ts'

/** The server's time in milliseconds, in at least eight places. */
const TIME = /^ *\d+(?<=^.{8,}) /

/**
 * A line without the server's time. Only what the server prints on its output has one, and not a line that goes on from
 * the one before, nor what its remote console answers.
 */
export const plainLine = (line: string): string => line.replace(TIME, '')

/** Someone on the server. */
export type Client = {
  slot: number
  /** Another for each visit, also in the same slot. */
  userid: number
  /** As the game has it, with its colour codes. */
  name: string
  side: 'Axis' | 'Allies' | 'SPEC'
  bot: boolean
  /** How a person is known again, or null for a game that gives no key. */
  key: PlayerKey | null
}

/** Who is on a server, by slot, those who joined last at the end. */
export type Clients = ReadonlyMap<number, Client>

/** What is kept of a run's lines. */
export type Roster = {
  clients: Map<number, Client>
  /** How many visits there were. */
  visits: number
  /** What a `Userinfo: ` line said of someone, until the next line says of whom. */
  info?: Info
}
type Info = Pick<Client, 'name' | 'bot' | 'key'>

export const newRoster = (): Roster => ({ clients: new Map(), visits: 0 })

/** What a line said. */
export type Heard = {
  /** Nobody may read it. */
  hidden: boolean
  /** Someone joined, or is known by a key from now on: a ban may be theirs. */
  joined?: Client
  /** The slot someone left. */
  left?: number
}

/** The words before what a player's game sent. */
const SETTINGS = 'Userinfo: '
/** The same with a colour before them. */
const COLOURED = /^\s*(?:\^.\s*)*Userinfo: /
/** A player's message, as the game's log and as players have it (chat.ts). Whatever is in it was meant to be read. */
const MESSAGE = /^(?:say(?:teamnl|team|buddy)?: \^7|\^7.*\^7\)?: \^[235])/
/** Someone's name and side, which is no secret, whatever they are called. */
const CHANGED = /^ClientUserinfoChanged: (\d+) n\\([^\\]*)\\t\\(\d+)\\/
/** Names of what a player's game sends, one of which is in any part of such a line. Only the first few are secrets. */
const SECRETS =
  /Userinfo: \\|\\(?:_oa|_pw|cl_guid|g_password|password|rconpassword|sv_privatepassword|ip|name|rate|snaps|etVersion|cg_uinfo)\\/i
/** A player's key. The game also says it when it turns someone away. */
const KEY = /(?<![\dA-Z])[\dA-F]{32}(?![\dA-Z])/i

/** Whether nobody may read a line: it has a password, a key or an address a player's game sent, or a part of one. */
export function isSecret(line: string): boolean {
  if (COLOURED.test(line)) return true
  if (MESSAGE.test(line)) return false
  const rest = line.replace(CHANGED, '')
  return SECRETS.test(rest) || KEY.test(rest)
}

const LEFT = /^ClientDisconnect: (\d+)$/
/** The game's own word to everyone, which it may print between the two lines. */
const BROADCAST = 'broadcast: '

/** The game's `team_t`. Someone who only just connected watches. */
const SIDES: Readonly<Record<string, Client['side']>> = { 1: 'Axis', 2: 'Allies' }

/** What `\name\Rasa\cl_guid\…\ip\…` says of someone, or nothing when the line was cut: a part could name another key. */
function readInfo(text: string): Info | undefined {
  const values = new Map([...text.matchAll(/\\([^\\]*)\\([^\\]*)/g)].map(([, key = '', value = '']) => [key, value]))
  // The server itself writes the address, and at the end, so nobody passes for a bot.
  const address = values.get('ip')
  if (!address) return
  const bot = address === 'bot'
  return {
    name: values.get('name') ?? '',
    bot,
    key: bot ? null : playerKey(values.get('_oa') ?? '', values.get('cl_guid') ?? '')
  }
}

/** The game takes some of a name's spaces out, and gives a name to who has none. */
const sameName = (sent: string, kept: string): boolean => {
  const bare = (name: string) => name.replace(/\s/g, '')
  return bare(sent) === bare(kept) || (kept === 'UnnamedPlayer' && !bare(sent.replace(/\^[^^]/g, '')))
}

/** Whether what a game sent is from someone else than who was in the slot. */
const isAnother = (known: Client, info: Info): boolean =>
  known.bot !== info.bot || (!!known.key && !!info.key && known.key.value !== info.key.value)

function change(roster: Roster, slot: number, name: string, side: Client['side'], sent?: Info): Client | undefined {
  const before = roster.clients.get(slot)
  // Lines of the server's output and of its remote console can come in between each other.
  const info = sent && sameName(sent.name, name) ? sent : undefined
  if (before && !(info && isAnother(before, info))) {
    const key = before.key ?? info?.key ?? null
    const client = { ...before, name, side, key }
    roster.clients.set(slot, client)
    return key && !before.key ? client : undefined
  }
  const client: Client = {
    slot,
    userid: ++roster.visits,
    name,
    side,
    bot: info?.bot ?? false,
    key: info?.key ?? null
  }
  // At the end: they came last.
  roster.clients.delete(slot)
  roster.clients.set(slot, client)
  return client
}

/** Takes a line of the server's into its roster, and says what it was. A new map keeps everyone in their slots. */
export function follow(roster: Roster, line: string): Heard {
  const { info } = roster
  if (!line.startsWith(BROADCAST)) roster.info = undefined
  if (isSecret(line)) {
    if (line.startsWith(SETTINGS)) roster.info = readInfo(line.slice(SETTINGS.length))
    return { hidden: true }
  }
  const [, slot, name = '', side = ''] = CHANGED.exec(line) ?? []
  if (slot) return { hidden: false, joined: change(roster, Number(slot), name, SIDES[side] ?? 'SPEC', info) }
  const left = LEFT.exec(line)
  if (!left) return { hidden: false }
  roster.clients.delete(Number(left[1]))
  return { hidden: false, left: Number(left[1]) }
}
