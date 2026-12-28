// Bots on a GoldSrc game's server, whichever program plays them: their settings, how many play, and their names. The
// main process checks and applies the settings, and the pages draw their controls. Pure, so pages may import it.
import type { BotSettings } from './settings.ts'

/** The bots' skills, by their number in the settings. */
export const skills = ['Newbie', 'Average', 'Normal', 'Pro', 'Godlike'] as const

export const defaultBots = (): BotSettings => ({ enabled: false, fill: 6, skill: 2, playWhenEmpty: false })

/** The most players bots fill a server to: they always leave one slot free for a person to join. */
export const fillLimit = (slots: number): number => slots - 1

/**
 * How many bots play beside `players` people on a team: up to `fill` players in all, none on an empty server unless
 * they play there too, and always one slot left free for the next person to join.
 */
export function botCount(bots: BotSettings, players: number, slots: number): number {
  if (!bots.enabled || (!bots.playWhenEmpty && players === 0)) return 0
  return Math.max(0, Math.min(bots.fill, fillLimit(slots)) - players)
}

/**
 * Checks bot settings from disk or a page (untrusted) and returns a clean copy. A setting missing from an older profile
 * takes its default. Bots fill to at most the server's player slots.
 */
export function validateBots(input: unknown, slots: number): BotSettings {
  const bots = defaultBots()
  if (input === undefined) return { ...bots, fill: Math.min(bots.fill, slots) }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw Error('Invalid bot settings.')
  const given = input as Partial<Record<keyof BotSettings, unknown>>
  for (const key of ['enabled', 'playWhenEmpty'] as const) {
    const value = given[key] ?? bots[key]
    if (typeof value !== 'boolean') throw Error('Invalid bot settings.')
    bots[key] = value
  }
  const { fill = bots.fill, skill = bots.skill } = given
  if (typeof fill !== 'number' || !Number.isInteger(fill) || fill < 1 || fill > 32)
    throw Error('Bots fill to 1 to 32 players.')
  if (typeof skill !== 'number' || !Number.isInteger(skill) || skill < 0 || skill >= skills.length)
    throw Error('Invalid bot skill.')
  return { ...bots, fill: Math.min(fill, slots), skill }
}

/** Bot names, in place of the lists the bots come with. */
export const names = [
  'Ace',
  'Badger',
  'Blitz',
  'Bolt',
  'Breaker',
  'Cinder',
  'Cobalt',
  'Comet',
  'Dagger',
  'Drift',
  'Echo',
  'Falcon',
  'Flint',
  'Frost',
  'Granite',
  'Havoc',
  'Hawk',
  'Jackal',
  'Jinx',
  'Kestrel',
  'Lynx',
  'Maverick',
  'Mongoose',
  'Nomad',
  'Onyx',
  'Orbit',
  'Pike',
  'Quartz',
  'Raven',
  'Rook',
  'Sable',
  'Shade',
  'Sparrow',
  'Static',
  'Talon',
  'Tundra',
  'Viper',
  'Vortex',
  'Wolf',
  'Zephyr'
]
