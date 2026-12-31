import assert from 'node:assert/strict'
import test from 'node:test'
import {
  actionNote,
  adminCount,
  canAct,
  goesToo,
  menuBack,
  noBans,
  playerMenu,
  sectionNames,
  standing,
  timeLeft,
  viaText
} from '../src/renderer/admins-view.ts'
import { showSections } from '../src/renderer/nav.ts'
import { cs16 } from '../src/games/cs16/game.ts'
import { dod } from '../src/games/dod/game.ts'
import { et } from '../src/games/et/game.ts'
import { hldm } from '../src/games/hldm/game.ts'
import { quake3 } from '../src/games/quake3/game.ts'
import type { Player } from '../src/shared/types.ts'

const teams = cs16.teams()

const viper = { name: 'Viper', score: 3, seconds: 60, userid: 5, bot: false }
const labels = (player: Player & { userid: number }, level: Parameters<typeof playerMenu>[1]) =>
  playerMenu(player, level, teams).items.map(
    item => item.label + (item.disabled ? ' (now)' : '') + (item.open ? ' >' : '')
  )

test("a player's menu: roles, a team, a kick and a ban, a level at a time; bots only move", () => {
  assert.deepEqual(labels(viper, 'root'), ['Make admin… >', 'Move to… >', 'Kick', 'Ban… >'])
  assert.equal(playerMenu(viper, 'root', teams).title, 'Viper')
  assert.equal(playerMenu(viper, 'root', teams).back, false)
  assert.deepEqual(labels({ ...viper, role: 'admin' }, 'root')[0], 'Change role… >')
  // Bots fill the server, so a bot kicked comes straight back.
  assert.deepEqual(labels({ ...viper, bot: true }, 'root'), ['Move to… >'])
  // The role the player has shows as theirs; a player with one can lose it.
  assert.deepEqual(labels(viper, 'role'), ['Owner', 'Admin', 'Moderator'])
  assert.deepEqual(labels({ ...viper, role: 'admin' }, 'role'), ['Owner', 'Admin (now)', 'Moderator', 'No role'])
  assert.deepEqual(playerMenu({ ...viper, role: 'admin' }, 'role', teams).items.at(-1)?.action, {
    kind: 'revoke',
    userid: 5
  })
  assert.deepEqual(
    playerMenu(viper, 'team', teams).items.map(item => item.action),
    [
      { kind: 'team', userid: 5, team: 'T' },
      { kind: 'team', userid: 5, team: 'CT' },
      { kind: 'team', userid: 5, team: 'SPEC' }
    ]
  )
  assert.deepEqual(
    playerMenu(viper, 'ban', teams).items.map(item => item.action),
    [30, 1440, 10080, 0].map(minutes => ({ kind: 'ban', userid: 5, minutes }))
  )
  assert.ok(playerMenu(viper, 'ban', teams).back)
})

test("Half-Life's players move between their mode's teams, and only to watch when everyone is for themselves", () => {
  const moves = (mode: 'hlffa' | 'hltdm' | 'hlctf') =>
    playerMenu(viper, 'team', hldm.teams(mode)).items.map(item => item.label)
  assert.deepEqual(moves('hltdm'), ['Soldiers', 'Scientists', 'Spectators'])
  assert.deepEqual(moves('hlctf'), ['Blue team', 'Red team', 'Spectators'])
  assert.deepEqual(moves('hlffa'), ['Spectators'])
  const move = { kind: 'team', userid: 5, team: 'hgrunt' } as const
  assert.equal(actionNote(move, 'Viper', hldm.teams('hltdm')), 'Moved Viper to the soldiers.')
})

test('a game without admins has no roles to give, and its Admins section is called Bans', () => {
  const items = playerMenu(viper, 'root', et.teams(), !et.bansOnly).items.map(item => item.label)
  assert.deepEqual(items, ['Move to…', 'Kick', 'Ban…'])
  assert.deepEqual(
    playerMenu(viper, 'team', et.teams()).items.map(item => item.label),
    ['Axis', 'Allies', 'Spectators']
  )
  assert.deepEqual(sectionNames(et), { admins: 'Bans' })
  assert.deepEqual(sectionNames({}), {})
  assert.doesNotMatch(noBans(et), /admin/i)
  assert.match(noBans({}), /Admins ban from the game/)
  assert.equal(goesToo(et), 'Its settings, maps and bans go with it.')
  assert.equal(goesToo(quake3), 'Its settings, maps and admins go with it.')
  assert.equal(goesToo(cs16), 'Its settings, maps, plugins and admins go with it.')
})

test('a player has their role in a column of its own, and a game without roles marks its bots by their names', () => {
  const bot = { ...viper, bot: true }
  assert.deepEqual(standing({ ...viper, role: 'admin' }, {}), { mark: '', role: 'Admin' })
  assert.deepEqual(standing(viper, {}), { mark: '', role: '' })
  assert.deepEqual(standing(bot, {}), { mark: '', role: 'Bot' })
  assert.deepEqual(standing(bot, et), { mark: 'Bot', role: null })
  assert.deepEqual(standing(viper, et), { mark: '', role: null })
})

// The game's section has the bans alone, so its panel is called Bans as its tab is, for whoever hears the page.
test('a panel is called what its tab is, by the game of the server shown', t => {
  const made = new Map<string, { name: string | null; hidden: boolean; textContent: string }>()
  const at = (selector: string) => {
    const node = made.get(selector) ?? {
      name: null,
      hidden: false,
      textContent: '',
      setAttribute(attribute: string, value: string) {
        if (attribute === 'aria-label') this.name = value
      }
    }
    made.set(selector, node)
    return node
  }
  const globals = globalThis as unknown as Record<string, unknown>
  const saved = globals.document
  globals.document = { querySelector: at, querySelectorAll: () => [] }
  t.after(() => {
    globals.document = saved
  })
  showSections(et.sections, sectionNames(et))
  assert.deepEqual([at('#admins').name, at('#roster').name], ['Bans', 'Players'])
  showSections(quake3.sections, sectionNames({}))
  assert.equal(at('#admins').name, 'Admins')
})

test('Esc goes back up a level, and closes the menu from the top', () => {
  assert.equal(menuBack('ban'), 'root')
  assert.equal(menuBack('role'), 'root')
  assert.equal(menuBack('root'), undefined)
})

test('only players the admin plugin has listed get a menu', () => {
  assert.equal(canAct(viper), true)
  assert.equal(canAct({ name: 'New', score: 0, seconds: 1 }), false)
})

test('what the host is told after an action, and how long bans and invites have left', () => {
  assert.equal(actionNote({ kind: 'grant', userid: 5, role: 'admin' }, 'Viper', teams), 'Viper is now an admin.')
  assert.equal(actionNote({ kind: 'grant', userid: 5, role: 'moderator' }, 'Viper', teams), 'Viper is now a moderator.')
  assert.equal(actionNote({ kind: 'ban', userid: 5, minutes: 1440 }, 'Viper', teams), 'Banned Viper for a day.')
  assert.equal(actionNote({ kind: 'ban', userid: 5, minutes: 0 }, 'Viper', teams), 'Banned Viper until you lift it.')
  assert.equal(
    actionNote({ kind: 'team', userid: 5, team: 'CT' }, 'Viper', teams),
    'Moved Viper to the counter-terrorists.'
  )
  for (const game of [et, dod]) {
    const moved = (team: 'Axis' | 'Allies' | 'SPEC') =>
      actionNote({ kind: 'team', userid: 5, team }, 'Viper', game.teams())
    assert.equal(moved('Axis'), 'Moved Viper to the Axis.', game.id)
    assert.equal(moved('Allies'), 'Moved Viper to the Allies.', game.id)
    assert.equal(moved('SPEC'), 'Moved Viper to the spectators.', game.id)
  }
  const now = 1_000_000_000
  assert.equal(timeLeft(0, now), 'Until lifted')
  assert.equal(timeLeft(now + 8 * 60_000 - 1, now), '8 min left')
  assert.equal(timeLeft(now + 1000, now), '1 min left')
  assert.equal(timeLeft(now + 5 * 3_600_000, now), '5 h left')
  assert.equal(timeLeft(now + 7 * 86_400_000, now), '7 days left')
  assert.equal(adminCount(1, 0), '1 admin')
  assert.equal(adminCount(3, 2), '3 admins, 2 invites')
  assert.equal(viaText('password'), 'Name and password')
})
