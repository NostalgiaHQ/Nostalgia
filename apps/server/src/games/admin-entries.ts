// A server's admins, invite codes and bans as the file that keeps them has them, and the host's changes to them. A
// GoldSrc server's file is shared with its admin plugin (goldsrc/admins.ts), which reads and writes the same lines;
// an id Tech 3 game's is Nostalgia Server's own (idtech3/desk-file.ts). Pure, so it is tested without a server.
import crypto from 'node:crypto'
import type { AdminAction, AdminView, Role, Team } from '../shared/types.ts'

export const roles: readonly Role[] = ['moderator', 'admin', 'owner']
/** How long an invite code works, in minutes. */
export const inviteMinutes = 10
/** The longest ban the host can give, in minutes: a year. 0 bans until the ban is lifted. */
export const longestBan = 525_600

const types = ['admin', 'invite', 'ban'] as const
const matches = ['key', 'password', 'code', 'id', 'ip', 'name'] as const
/** A line of the admins file. `until` is in Unix seconds, 0 for ever; `role` is '' for a ban. */
export type Entry = {
  type: (typeof types)[number]
  id: number
  role: Role | ''
  match: (typeof matches)[number]
  value: string
  secret: string
  until: number
  name: string
  by: string
}

export const sha256 = (text: string): string => crypto.createHash('sha256').update(text).digest('hex')

/** A line's fields as AMX Mod X's parse() reads them: quoted ones with their spaces, others up to a space. */
export function fields(line: string): string[] {
  return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map(([, quoted, bare]) => quoted ?? bare ?? '')
}

/** The entries in the file's text that the plugin would load: well formed, and not run out at `now` (milliseconds). */
export function parseEntries(text: string, now = Date.now()): Entry[] {
  const entries: Entry[] = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith(';')) continue
    const parts = fields(trimmed)
    if (parts.length !== 9) continue
    const [type = '', id, role = '', match = '', value = '', secret = '', until, name = '', by = ''] = parts
    const known = <T extends string>(list: readonly T[], item: string): item is T => list.includes(item as T)
    if (!known(types, type) || !known(matches, match)) continue
    const ends = Number(until)
    const rank = role.toLowerCase()
    if (!Number.isInteger(ends) || (ends && ends * 1000 <= now) || (type !== 'ban' && !known(roles, rank))) continue
    entries.push({
      type,
      id: Number(id) || 0,
      role: known(roles, rank) ? rank : '',
      match,
      value,
      secret,
      until: ends,
      name,
      by
    })
  }
  return entries
}

/** A name or text as the file can hold it: no double quotes or line breaks, as the plugin writes them. */
const clean = (text: string) => text.replace(/"/g, "'").replace(/[\r\n]/g, ' ')

/** The file's text. `note` says at its top what the file is and who writes it. */
export function formatEntries(entries: readonly Entry[], note: string): string {
  const quote = (value: string | number) => `"${clean(String(value))}"`
  return (
    [
      `; ${note}`,
      '; type, id, role, matched by, value, password hash, until (Unix time, 0 for ever), name, made by',
      ...entries.map(entry =>
        [entry.type, entry.id, entry.role, entry.match, entry.value, entry.secret, entry.until, entry.name, entry.by]
          .map(quote)
          .join(' ')
      )
    ].join('\n') + '\n'
  )
}

/** The id of an entry that joins these: none of them has it, nor the one it takes the place of. */
export const nextId = (entries: readonly Entry[]): number => Math.max(0, ...entries.map(({ id }) => id)) + 1

/** Whether an entry is for whoever is known so. */
export const isFor = (entry: Entry, { match, value }: Pick<Entry, 'match' | 'value'>): boolean =>
  entry.match === match && entry.value === value

/** The entries with a ban on whoever is known so, in place of one they had. `minutes` is 0 until the ban is lifted. */
export const withBan = (
  entries: readonly Entry[],
  known: Pick<Entry, 'match' | 'value'>,
  { name, by, minutes }: { name: string; by: string; minutes: number },
  now = Date.now()
): Entry[] => [
  ...entries.filter(entry => !(entry.type === 'ban' && isFor(entry, known))),
  {
    type: 'ban',
    id: nextId(entries),
    role: '',
    match: known.match,
    value: known.value,
    secret: '',
    until: minutes ? Math.floor(now / 1000) + minutes * 60 : 0,
    name,
    by
  }
]

const order = (role: Role | '') => roles.indexOf(role as Role)

/** What the Admins section shows: admins by role, most first, then by name; invites and bans as they were made. */
export function view(entries: readonly Entry[]): AdminView {
  const role = (entry: Entry) => entry.role as Role
  return {
    admins: entries
      .filter(entry => entry.type === 'admin')
      .sort((a, b) => order(b.role) - order(a.role) || a.name.localeCompare(b.name))
      .map(entry => ({
        id: entry.id,
        role: role(entry),
        name: entry.name,
        via: entry.match === 'password' ? 'password' : 'key',
        by: entry.by
      })),
    invites: entries
      .filter(entry => entry.type === 'invite')
      .map(entry => ({ id: entry.id, role: role(entry), until: entry.until * 1000 })),
    bans: entries
      .filter(entry => entry.type === 'ban')
      .map(entry => ({ id: entry.id, name: entry.name, until: entry.until * 1000, by: entry.by }))
  }
}

// Letters and digits that can't be mistaken for each other when read out: no I, O, 0 or 1.
const codeLetters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** A new invite code, as players type it: "7K2-QX9". */
export function inviteCode(random: (max: number) => number = crypto.randomInt): string {
  const letters = Array.from({ length: 6 }, () => codeLetters[random(codeLetters.length)])
  return letters.slice(0, 3).join('') + '-' + letters.slice(3).join('')
}

/** An invite code as the plugin keeps it: upper case, without dashes or spaces (nostalgia_admin.inc's oa_code). */
export const normalCode = (code: string): string => code.replace(/[-\s]/g, '').toUpperCase()

export const isUserid = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) < 1_000_000
const isRole = (value: unknown): value is Role => roles.includes(value as Role)

/** A player name an admin signs in with: what the game allows, less what the file can't hold. */
export function checkName(name: unknown): string {
  if (typeof name !== 'string' || !name.trim() || name.length > 31 || /["\\\p{Cc}]/u.test(name)) {
    throw Error('Enter a player name of up to 31 characters, without quotes or backslashes.')
  }
  return name.trim()
}

/** A password players type as `setinfo _pw "..."`: no quotes or backslashes, which userinfo can't hold. */
export function checkPassword(password: unknown): string {
  if (typeof password !== 'string' || password.length < 4 || password.length > 32 || /["\\\p{Cc}]/u.test(password)) {
    throw Error('Choose a password of 4 to 32 characters, without quotes or backslashes.')
  }
  return password
}

/** Checks an action from the page, on a server whose players can move to these teams. */
export function validateAction(input: unknown, teams: readonly Team[]): AdminAction {
  const action = (input ?? {}) as Record<string, unknown>
  const userid = () => {
    if (!isUserid(action.userid)) throw Error('That player has left.')
    return action.userid
  }
  const role = () => {
    if (!isRole(action.role)) throw Error('Choose a role: moderator, admin or owner.')
    return action.role
  }
  switch (action.kind) {
    case 'grant':
      return { kind: 'grant', userid: userid(), role: role() }
    case 'revoke':
      return { kind: 'revoke', userid: userid() }
    case 'kick':
      return { kind: 'kick', userid: userid() }
    case 'team':
      if (!teams.includes(action.team as Team)) throw Error('Choose one of the game’s teams, or the spectators.')
      return { kind: 'team', userid: userid(), team: action.team as Team }
    case 'ban': {
      const minutes = action.minutes
      if (!Number.isInteger(minutes) || (minutes as number) < 0 || (minutes as number) > longestBan) {
        throw Error('Ban for up to a year, or until you lift it.')
      }
      return { kind: 'ban', userid: userid(), minutes: minutes as number }
    }
    case 'invite':
      return { kind: 'invite', role: role() }
    case 'password':
      return { kind: 'password', name: checkName(action.name), password: checkPassword(action.password), role: role() }
    case 'remove':
      if (!Number.isInteger(action.id) || (action.id as number) <= 0) throw Error('That entry is gone.')
      return { kind: 'remove', id: action.id as number }
    default:
      throw Error('Unknown admin action.')
  }
}

/** The entries after an action taken while the server is stopped. Actions on players need it running. */
export function applyOffline(entries: readonly Entry[], action: AdminAction, code = '', now = Date.now()): Entry[] {
  const id = nextId(entries)
  const base = { secret: '', until: 0, name: '', by: 'Nostalgia Server' }
  switch (action.kind) {
    case 'invite':
      return [
        ...entries,
        {
          ...base,
          type: 'invite',
          id,
          role: action.role,
          match: 'code',
          value: sha256(normalCode(code)),
          until: Math.floor(now / 1000) + inviteMinutes * 60
        }
      ]
    case 'password': {
      const value = action.name.toLowerCase()
      // One password per name: a new one replaces it.
      return [
        ...entries.filter(entry => !(entry.type === 'admin' && entry.match === 'password' && entry.value === value)),
        {
          ...base,
          type: 'admin',
          id,
          role: action.role,
          match: 'password',
          value,
          secret: sha256(action.password),
          name: action.name
        }
      ]
    }
    case 'remove':
      return entries.filter(entry => entry.id !== action.id)
    default:
      throw Error('Start the server to act on its players.')
  }
}
