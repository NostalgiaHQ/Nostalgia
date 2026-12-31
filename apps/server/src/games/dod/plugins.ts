// The plugins of a Day of Defeat server, and the check of what a host chose of them.
import type { Plugin } from '../../shared/types.ts'
import { advertisement, pingKicker, welcome } from '../goldsrc/catalog.ts'
import { checkAmxx } from '../goldsrc/plugin-settings.ts'
import type { AmxxSettings } from '../goldsrc/settings.ts'

// IDs double as filenames: each is in the bundle's dayofdefeat folder, compiled for this game (native/build.py).
export const catalog: Plugin[] = [
  {
    id: 'votekick',
    name: 'Vote kick',
    required: true,
    description:
      'A player with 5 kills can ask their team to vote a teammate off, once in 5 minutes. Type /votekick in chat.'
  },
  {
    id: 'nostalgia_admin',
    name: 'Admins',
    required: true,
    description: 'Admins and moderators you choose kick, ban, slap, move players, change the map and start map votes.'
  },
  advertisement,
  welcome,
  pingKicker,
  // The host's choice, unlike in the other games: an arena's announcer doesn't suit this one.
  {
    id: 'ultimate_sounds',
    name: 'Ultimate Sounds',
    description: 'Announce streaks, headshots and kills with a knife, a spade or a bayonet.'
  }
]

/** Checks plugin settings from disk or a page, and completes them. */
export const validateAmxx = (input?: unknown): AmxxSettings => checkAmxx(catalog, input)
