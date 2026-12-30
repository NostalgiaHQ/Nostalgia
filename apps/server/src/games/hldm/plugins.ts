// The plugins of a Half-Life Deathmatch server, and the check of what a host chose of them.
import { advertisement, pingKicker, welcome } from '../goldsrc/catalog.ts'
import { checkAmxx } from '../goldsrc/plugin-settings.ts'
import type { AmxxSettings } from '../goldsrc/settings.ts'
import type { Plugin } from '../../shared/types.ts'

// IDs double as filenames: each is in the bundle's halflife folder, compiled for this game (native/build.py).
export const catalog: Plugin[] = [
  {
    id: 'ultimate_sounds',
    name: 'Ultimate Sounds',
    required: true,
    description: 'Announce streaks, headshots and crowbar kills.'
  },
  {
    id: 'votekick',
    name: 'Vote kick',
    required: true,
    description:
      'A player with 5 kills can ask the server to vote someone off, once in 5 minutes. Type /votekick in chat.'
  },
  {
    id: 'nostalgia_admin',
    name: 'Admins',
    required: true,
    description: 'Admins and moderators you choose kick, ban, slap, move players, change the map and start map votes.'
  },
  advertisement,
  welcome,
  pingKicker
]

/** Checks plugin settings from disk or a page, and completes them. */
export const validateAmxx = (input?: unknown): AmxxSettings => checkAmxx(catalog, input)
