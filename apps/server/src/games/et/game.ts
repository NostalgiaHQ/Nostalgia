// Wolfenstein: Enemy Territory as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game } from '../game.ts'
import { ET_LICENCE } from './licence.ts'
import { mapGroups } from './maps.ts'
import { etMode, TEAMS } from './modes.ts'
import { type EtSettings, PORT, SLOTS } from './settings.ts'

export const et = {
  id: 'et',
  name: 'Enemy Territory',
  port: PORT,
  slots: SLOTS,
  sections: ['roster', 'chat', 'terminal', 'rotation', 'rules', 'bots', 'admins', 'general'],
  bansOnly: true,
  publicList: null,
  files: {
    own: 'a folder that holds etmain',
    engine: "ET: Legacy's server, its game code and Nostalgia's bots.",
    download: {
      label: 'Download the game',
      text: 'About 276 MB: Wolfenstein: Enemy Territory, the whole game. It needs 510 MB of free space while it is unpacked.',
      starting: 'Starting the download…',
      source: 'The game is free. It comes straight from Splash Damage, who made it.',
      licence: ET_LICENCE
    }
  },
  modes: [{ id: 'etobj', name: MODE_NAMES.etobj, text: 'One team attacks, the other holds', picture: 'etobj' }],
  teams: () => TEAMS,
  mapGroups: (maps: readonly string[]) => mapGroups(maps),
  modeOf: (settings: EtSettings) => settings.mode,
  withMode: (settings: EtSettings, next: GameMode) => ({ ...settings, mode: etMode(next) })
} as const satisfies Game<'et', EtSettings>
