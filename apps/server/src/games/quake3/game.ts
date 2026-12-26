// Quake III Arena as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game, ModeInfo } from '../game.ts'
import { mapGroups } from './maps.ts'
import { type Quake3Mode, quake3Mode } from './modes.ts'
import type { Quake3Settings } from './settings.ts'

const mode = (id: Quake3Mode, text: string): ModeInfo => ({ id, name: MODE_NAMES[id], text, picture: null })

export const quake3 = {
  id: 'quake3',
  name: 'Quake III Arena',
  port: 27960,
  slots: 8,
  sections: ['roster', 'terminal', 'rotation', 'rules', 'general'],
  files: {
    own: 'a folder that holds baseq3 (the full game) or demoq3 (the demo)',
    engine: "ioquake3's server and its game code.",
    download: {
      label: 'Download the demo',
      text: "About 47 MB: id Software's free demo, with four maps.",
      starting: 'Starting the download…'
    }
  },
  modes: [
    mode('q3ffa', 'Everyone for themselves'),
    mode('q3tdm', 'Two teams, most frags'),
    mode('q3duel', 'One on one, winner stays'),
    mode('q3ctf', 'Bring their flag home')
  ],
  mapGroups: (maps: readonly string[]) => mapGroups(maps),
  modeOf: (settings: Quake3Settings) => settings.mode,
  // The main process fits the maps to the mode as it checks the settings (config.ts).
  withMode: (settings: Quake3Settings, next: GameMode) => ({ ...settings, mode: quake3Mode(next) })
} as const satisfies Game<'quake3', Quake3Settings>
