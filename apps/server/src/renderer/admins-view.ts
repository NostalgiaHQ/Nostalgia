// What the Players section's row menu and the Admins section show, as pure functions of the data.
import { type Game, teamWord } from '../games/game.ts'
import type { Section, TeamInfo } from '../shared/games.ts'
import type { AdminAction, Player, Role } from '../shared/types.ts'
import { plural } from './format.ts'

export const roleNames: Record<Role, string> = { owner: 'Owner', admin: 'Admin', moderator: 'Moderator' }
const roleOrder: readonly Role[] = ['owner', 'admin', 'moderator']

/** What a game calls its sections, where that differs: without admins, the Admins section has its bans alone. */
export const sectionNames = ({ bansOnly }: Pick<Game, 'bansOnly'>): Partial<Record<Section, string>> =>
  bansOnly ? { admins: 'Bans' } : {}

/** What someone on the server is, in the Role column or, where a game has no roles (null), beside their name. */
export function standing(
  { role, bot, seconds }: Player,
  { bansOnly }: Pick<Game, 'bansOnly'>
): { mark: string; role: string | null } {
  const kind = role ? roleNames[role] : bot || seconds < 0 ? 'Bot' : ''
  return bansOnly ? { mark: kind, role: null } : { mark: '', role: kind }
}

/** What goes with a server that is deleted. */
export const goesToo = ({ sections, bansOnly }: Pick<Game, 'sections' | 'bansOnly'>): string =>
  `Its settings, maps${sections.includes('plugins') ? ', plugins' : ''} and ${bansOnly ? 'bans' : 'admins'} go with it.`

/** The Admins section's line for a server no one is banned from. */
export const noBans = ({ bansOnly }: Pick<Game, 'bansOnly'>): string =>
  bansOnly ? 'No one is banned. You ban from Players.' : 'No one is banned. Admins ban from the game, you from Players.'

/** A row menu's levels: the first, then a choice the first leads to. Esc goes back up a level. */
export type MenuLevel = 'root' | 'role' | 'team' | 'ban'
/** An item: it acts, or opens a level. A disabled one shows what is already so (the player's role). */
export type MenuItem = { label: string; action?: AdminAction; open?: MenuLevel; danger?: boolean; disabled?: boolean }
export type Menu = { title: string; items: MenuItem[]; back: boolean }

/** Ban lengths, in minutes; 0 until the ban is lifted. */
export const banLengths: readonly { label: string; minutes: number }[] = [
  { label: 'For 30 minutes', minutes: 30 },
  { label: 'For a day', minutes: 1440 },
  { label: 'For a week', minutes: 10080 },
  { label: 'Until I lift it', minutes: 0 }
]

/** A player can be acted on once the admin plugin has given their user ID. */
export const canAct = (player: Player): player is Player & { userid: number } => player.userid !== undefined

/**
 * The row menu for a player, at a level, on a server with these teams. Bots only move; people also get bans, and roles
 * where the game has `admins`.
 */
export function playerMenu(
  player: Player & { userid: number },
  level: MenuLevel,
  teams: readonly TeamInfo[],
  admins = true
): Menu {
  const { userid } = player
  switch (level) {
    case 'role':
      return {
        title: 'Role',
        back: true,
        items: [
          ...roleOrder.map(role => ({
            label: roleNames[role],
            action: { kind: 'grant', userid, role } as const,
            disabled: player.role === role
          })),
          ...(player.role ? [{ label: 'No role', action: { kind: 'revoke', userid } as const, danger: true }] : [])
        ]
      }
    case 'team':
      return {
        title: 'Move to',
        back: true,
        items: teams.map(({ id, name }) => ({ label: name, action: { kind: 'team', userid, team: id } as const }))
      }
    case 'ban':
      return {
        title: 'Ban',
        back: true,
        items: banLengths.map(({ label, minutes }) => ({
          label,
          action: { kind: 'ban', userid, minutes } as const,
          danger: true
        }))
      }
    case 'root':
      return {
        title: player.name,
        back: false,
        // A bot kicked comes straight back: bots fill the server to the Bots section's number, which is where they go.
        items: player.bot
          ? [{ label: 'Move to…', open: 'team' }]
          : [
              ...(admins ? [{ label: player.role ? 'Change role…' : 'Make admin…', open: 'role' } as const] : []),
              { label: 'Move to…', open: 'team' },
              { label: 'Kick', action: { kind: 'kick', userid }, danger: true },
              { label: 'Ban…', open: 'ban', danger: true }
            ]
      }
  }
}

/** The level a key takes the menu to from `level`: Esc goes up, and closes it from the top (undefined). */
export const menuBack = (level: MenuLevel): MenuLevel | undefined => (level === 'root' ? undefined : 'root')

/** The toast after an action on a player. */
export function actionNote(action: AdminAction, name: string, teams: readonly TeamInfo[]): string {
  switch (action.kind) {
    case 'grant':
      return `${name} is now ${action.role === 'moderator' ? 'a' : 'an'} ${action.role}.`
    case 'revoke':
      return `${name} no longer has a role.`
    case 'team': {
      const team = teams.find(({ id }) => id === action.team)
      return `Moved ${name} to the ${team ? teamWord(team) : action.team}.`
    }
    case 'kick':
      return `Kicked ${name}.`
    case 'ban':
      return `Banned ${name} ${action.minutes ? (banLengths.find(length => length.minutes === action.minutes)?.label.toLowerCase() ?? `for ${action.minutes} minutes`) : 'until you lift it'}.`
    default:
      return 'Done.'
  }
}

/** How long is left until `until` (milliseconds), in words: "8 min left", "2 h left", "3 days left". 0 is for ever. */
export function timeLeft(until: number, now = Date.now()): string {
  if (!until) return 'Until lifted'
  const minutes = Math.max(1, Math.ceil((until - now) / 60000))
  if (minutes < 60) return `${minutes} min left`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} h left`
  return `${plural(Math.round(hours / 24), 'day', 'days')} left`
}

/** The Admins section's header count: "3 admins, 1 invite". */
export function adminCount(admins: number, invites: number): string {
  return [plural(admins, 'admin', 'admins'), ...(invites ? [plural(invites, 'invite', 'invites')] : [])].join(', ')
}

/** How an admin is known, in words. */
export const viaText = (via: 'key' | 'password'): string => (via === 'key' ? 'Game key' : 'Name and password')
