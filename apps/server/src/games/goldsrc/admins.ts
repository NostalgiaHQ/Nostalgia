// Nostalgia Server's side of the admin plugin (native/plugins/nostalgia_admin.sma): its files under amxmodx/data, read for
// the Players section and the Admins section. While the server is stopped Nostalgia Server edits the admins file itself; while
// it runs, changes go through the plugin's console commands instead, so the two never write the file at once.
import fs from 'node:fs'
import path from 'node:path'
import type { AdminAction, Player, Role } from '../../shared/types.ts'
import {
  type Entry,
  fields,
  formatEntries,
  inviteMinutes,
  isUserid,
  normalCode,
  parseEntries,
  roles,
  sha256
} from '../admin-entries.ts'
import { dataDir, managedAddons } from './addons.ts'
import type { Mod } from './query.ts'

export const adminsFile = 'nostalgia_admins.ini'
export const playersFile = 'nostalgia_players.ini'
const note =
  "Nostalgia Server's admins, invite codes and bans: Nostalgia Server writes this while the server is stopped, the nostalgia_admin plugin while it runs."

export function readEntries(root: string, mod: Mod, now = Date.now()): Entry[] {
  try {
    return parseEntries(fs.readFileSync(path.join(dataDir(root, mod), adminsFile), 'utf8'), now)
  } catch {
    return []
  }
}

export function writeEntries(root: string, mod: Mod, entries: readonly Entry[]): void {
  if (!fs.existsSync(path.join(root, mod))) throw Error('Install the engine first, under Game files.')
  managedAddons(root, mod)
  fs.mkdirSync(dataDir(root, mod), { recursive: true })
  fs.writeFileSync(path.join(dataDir(root, mod), adminsFile), formatEntries(entries, note))
}

/** The plugin's console command for an action, while the server runs. An invite carries its new code. */
export function consoleCommand(action: AdminAction, code = ''): string {
  switch (action.kind) {
    case 'grant':
      return `oa_grant ${action.userid} ${action.role}`
    case 'revoke':
      return `oa_revoke ${action.userid}`
    case 'team':
      return `oa_team ${action.userid} ${action.team}`
    case 'kick':
      return `oa_kick ${action.userid}`
    case 'ban':
      return `oa_ban ${action.userid} ${action.minutes}`
    case 'invite':
      return `oa_invite ${normalCode(code)} ${action.role} ${inviteMinutes}`
    case 'password':
      return `oa_password "${action.name}" ${sha256(action.password)} ${action.role}`
    case 'remove':
      return `oa_remove ${action.id}`
  }
}

/** The players file's lines: each player's user ID, role and whether a bot, by name. */
export function parsePlayers(text: string): Map<string, { userid: number; role?: Role; bot: boolean }> {
  const players = new Map<string, { userid: number; role?: Role; bot: boolean }>()
  for (const line of text.split(/\r?\n/)) {
    const [userid, role, bot, name] = fields(line)
    if (name === undefined || !isUserid(Number(userid))) continue
    const rank = roles[Number(role) - 1]
    players.set(name, { userid: Number(userid), ...(rank ? { role: rank } : {}), bot: bot === '1' })
  }
  return players
}

/**
 * The query's roster with what the plugin knows of each player. Names match: the plugin writes the names the engine
 * keeps, which are unique on a server. Players the plugin hasn't written yet stay as they are.
 */
export function withRoles(roster: readonly Player[], players: ReturnType<typeof parsePlayers>): Player[] {
  return roster.map(player => {
    const known = players.get(player.name.replace(/"/g, "'"))
    return known ? { ...player, ...known } : player
  })
}

/** Reads the players file, or nothing when the plugin hasn't written one. */
export function readPlayers(root: string, mod: Mod): ReturnType<typeof parsePlayers> {
  try {
    return parsePlayers(fs.readFileSync(path.join(dataDir(root, mod), playersFile), 'utf8'))
  } catch {
    return new Map()
  }
}

/** When the admins file last changed, or 0 when there is none. */
export function changedAt(root: string, mod: Mod): number {
  return fs.statSync(path.join(dataDir(root, mod), adminsFile), { throwIfNoEntry: false })?.mtimeMs ?? 0
}
