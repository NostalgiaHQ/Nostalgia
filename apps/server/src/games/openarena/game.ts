// OpenArena as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game, ModeInfo } from '../game.ts'
import { mapGroups } from './maps.ts'
import { openArenaMode, type OpenArenaMode, teamsFor } from './modes.ts'
import type { OpenArenaSettings } from './settings.ts'

const mode = (id: OpenArenaMode, text: string): ModeInfo => ({ id, name: MODE_NAMES[id], text, picture: null })

export const openarena = {
  id: 'openarena',
  name: 'OpenArena',
  port: 27960,
  slots: 8,
  sections: ['roster', 'chat', 'terminal', 'rotation', 'rules', 'bots', 'admins', 'general'],
  publicList: null,
  files: {
    own: 'a folder that holds baseoa, with the packs Nostalgia makes of OpenArena',
    engine: "ioquake3's server and OpenArena's game code.",
    download: {
      label: 'Download OpenArena',
      text: 'About 308 MB: the whole game, with 52 maps. It is free.',
      starting: 'Starting the download…',
      source:
        'OpenArena 0.8.8 by the OpenArena team, under the GNU General Public License version 2 or later. ' +
        'Nostalgia packs it by map; the sources are beside the packs, at github.com/NostalgiaHQ/Nostalgia-openarena.'
    }
  },
  modes: [
    mode('oaffa', 'Everyone for themselves'),
    mode('oaduel', 'One on one, winner stays'),
    mode('oatdm', 'Two teams, most frags'),
    mode('oactf', 'Bring their flag home'),
    mode('oaelim', 'One life a round, all weapons')
  ],
  teams: mode => teamsFor(openArenaMode(mode)),
  mapGroups: (maps: readonly string[]) => mapGroups(maps),
  modeOf: (settings: OpenArenaSettings) => settings.mode,
  // The main process fits the maps to the mode as it checks the settings (config.ts).
  withMode: (settings: OpenArenaSettings, next: GameMode) => ({ ...settings, mode: openArenaMode(next) })
} as const satisfies Game<'openarena', OpenArenaSettings>
