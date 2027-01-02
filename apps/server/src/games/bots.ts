// Bots on a server, whichever game's and whichever program plays them: their settings, how many play, and the names of
// those that bring none of their own. The main process checks and applies the settings, and the pages draw their
// controls. Pure, so pages may import it.

/** A server's bots, saved with it. */
export type BotSettings = {
  enabled: boolean
  /** Bots join until the server has this many players, and one leaves each time a person joins. */
  fill: number
  /** 0 to 4, Newbie to Godlike. */
  skill: number
  /** Bots play on an empty server too. Off, they come when a person joins and leave with the last one. */
  playWhenEmpty: boolean
}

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

/** Bot names, in place of the lists the bots come with. At most 20 plain characters, as every game shows them. */
export const names = [
  // Nostalgia, and what it was like.
  'Nostalgic',
  'Mr. Nostalgia',
  'Captain Nostalgia',
  'Nostalgia Kid',
  'Nostalgic Ninja',
  'Nostalgic Sniper',
  'Agent Nostalgia',
  'Old School',
  'Retro Rocket',
  'Dial-Up Dan',
  '56k Warrior',
  'LAN Legend',
  'LAN Party Larry',
  'Cyber Cafe Kid',
  'Floppy Disk',
  'Blue Screen',
  'Ctrl Alt Defeat',
  'CRT Cowboy',
  'Pixel Punisher',
  '8-Bit Bandit',
  '16-Bit Hero',
  'Joystick Joe',
  'Arcade Ace',
  'Insert Coin',
  'High Score',
  'Extra Life',
  'Final Boss',
  'Cheat Code',
  'Konami Kid',
  'Game Over',
  'Press Start',
  'Turbo Button',
  'VHS Vigilante',
  'Be Kind Rewind',
  'Cassette Kid',
  'Walkman',
  'Boombox',
  'Tamagotchi',
  'Beeper',
  'Windows 98',
  'Minesweeper',
  'Y2K Bug',
  'Lag Lord',
  'Ping 999',
  'One More Round',
  // Heroes and villains of old films, series, comics and games.
  'Terminator',
  'RoboCop',
  'T-800',
  'T-1000',
  'Rambo',
  'Predator',
  'Xenomorph',
  'Ripley',
  'Snake Plissken',
  'John McClane',
  'Judge Dredd',
  'Mad Max',
  'Indiana Jones',
  'Rocky',
  'Ivan Drago',
  'Ghostbuster',
  'Gizmo',
  'Gremlin',
  'Beetlejuice',
  'Marty McFly',
  'Doc Brown',
  'Biff',
  'Neo',
  'Morpheus',
  'Trinity',
  'Agent Smith',
  'Darth Vader',
  'Boba Fett',
  'Han Solo',
  'Chewbacca',
  'Yoda',
  'Blade',
  'The Crow',
  'Zorro',
  'MacGyver',
  'Mr. T',
  'B.A. Baracus',
  'Hannibal Smith',
  'Knight Rider',
  'KITT',
  'Airwolf',
  'Walker',
  'Xena',
  'Hercules',
  'Mulder',
  'Scully',
  'ALF',
  'He-Man',
  'Skeletor',
  'Lion-O',
  'Optimus Prime',
  'Megatron',
  'Bumblebee',
  'Shredder',
  'Splinter',
  'Leonardo',
  'Raphael',
  'Donatello',
  'Michelangelo',
  'Inspector Gadget',
  'Dr. Claw',
  'Duke Nukem',
  'Doomguy',
  'Gordon Freeman',
  'G-Man',
  'Barney',
  'Lara Croft',
  'Solid Snake',
  'Max Payne',
  'Sub-Zero',
  'Scorpion',
  'Raiden',
  'Liu Kang',
  'Johnny Cage',
  'Ryu',
  'Blanka',
  'Guile',
  'M. Bison',
  'Mega Man',
  'Dr. Wily',
  'Pac-Man',
  'Sonic',
  'Dr. Robotnik',
  'Donkey Kong',
  'Bowser',
  'Earthworm Jim',
  'Crash',
  'Spyro',
  'Rayman',
  'Lemming',
  'Lo Wang',
  'Serious Sam',
  'Agent 47',
  'Kerrigan',
  'Diablo',
  'Guybrush',
  // Names for a fight.
  'Headhunter',
  'Nightstalker',
  'Widowmaker',
  'Bulletproof',
  'Trigger Happy',
  'Iron Fist',
  'Steel Viper',
  'Ghost Protocol',
  'Silent Thunder',
  'Rogue Wolf',
  'Black Mamba',
  'Night Hawk',
  'Warhound',
  'Juggernaut',
  'Sledgehammer',
  'Wrecking Ball',
  'Shockwave',
  'Firestarter',
  'Molotov',
  'Flashpoint',
  'Smoke Screen',
  'Ricochet',
  'Crossfire',
  'Deadbolt',
  'Lockdown',
  'Last Stand',
  'Hot Lead',
  'Dust Devil',
  'Cold Snap',
  'Blackout',
  'Bandit',
  'Renegade',
  'Outlaw',
  'Gunslinger',
  'Maverick',
  'Havoc',
  'Vortex',
  'Phantom',
  'Reaper',
  'Banshee',
  'Kingpin',
  'Tombstone',
  'Dynamite',
  'Nitro',
  'Overkill',
  'Rampage',
  'Wildcard',
  'Jackal',
  'Cobra',
  'Barracuda',
  'Hammerhead',
  'Razorback',
  'Grizzly',
  'Wolverine',
  'Nomad',
  'Spectre',
  'Zero Cool',
  'Quickscope',
  'Clutch King',
  'Bomb Squad',
  'Rush B',
  'Camper Van'
]
