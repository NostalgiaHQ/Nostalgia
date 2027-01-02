// Counter-Strike 1.6 as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game, ModeInfo, Picture } from '../game.ts'
import { mapGroups } from './maps.ts'
import { inMode, modeOf, TD_PLAYERS } from './modes.ts'
import { TEAMS } from './options.ts'
import type { Cs16Settings } from './settings.ts'

const mode = (id: GameMode, text: string, picture: Picture): ModeInfo => ({
  id,
  name: MODE_NAMES[id],
  text,
  picture
})

export const cs16 = {
  id: 'cs16',
  name: 'Counter-Strike 1.6',
  port: 27015,
  slots: 22,
  sections: ['roster', 'chat', 'terminal', 'rotation', 'rules', 'bots', 'plugins', 'admins', 'general'],
  publicList: "Xash3D's master servers",
  files: {
    own: 'a folder that holds valve and cstrike',
    engine: 'Xash3D FWGS, the game library, AMX Mod X and YaPB.',
    download: {
      label: 'Download from Steam',
      text: 'About 600 MB from Valve, downloaded once for every server.',
      starting: 'Starting Steam…'
    }
  },
  modes: [
    mode('classic', 'Bombs and hostages', 'classic'),
    mode('war3', 'Races and ultimates', 'war3'),
    mode('zombie', 'Outlast the infection', 'zombie'),
    mode('csdm', 'Back in a second', 'csdm'),
    mode('gungame', 'A gun every two kills', 'gungame'),
    {
      ...mode('td', 'Turrets against a hundred waves', 'td'),
      // Everyone defends together, so there is no side for bots to play.
      most: TD_PLAYERS,
      without: ['bots']
    }
  ],
  teams: () => TEAMS,
  mapGroups,
  modeOf: (settings: Cs16Settings) => modeOf(settings),
  withMode: (settings: Cs16Settings, mode: GameMode) => inMode(settings, mode)
} as const satisfies Game<'cs16', Cs16Settings>
