// Quake III Arena as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game, ModeInfo, Picture } from '../game.ts'
import { ID_LICENCE } from './licence.ts'
import { mapGroups } from './maps.ts'
import { type Quake3Mode, quake3Mode, teamsFor } from './modes.ts'
import type { Quake3Settings } from './settings.ts'

const mode = (id: Quake3Mode, text: string, picture: Picture | null): ModeInfo => ({
  id,
  name: MODE_NAMES[id],
  text,
  picture
})

export const quake3 = {
  id: 'quake3',
  name: 'Quake III Arena',
  port: 27960,
  slots: 8,
  sections: ['roster', 'chat', 'terminal', 'rotation', 'rules', 'bots', 'admins', 'general'],
  publicList: null,
  files: {
    own: 'a folder that holds baseq3 (the full game) or demoq3 (the demo)',
    engine: "ioquake3's server and its game code.",
    download: {
      label: 'Download the demo',
      text: "About 47 MB: id Software's free demo, with four maps.",
      starting: 'Starting the download…',
      source: "The demo is free. It comes straight from a public copy of id Software's download server.",
      licence: ID_LICENCE
    },
    full: {
      without: 'The free demo: four maps.',
      complete: 'The full game, with every map.',
      before: 'the demo',
      after: 'the full game',
      label: 'Get the full game',
      needs: 'You need to own Quake III Arena. We can’t supply its files.',
      file: {
        name: 'pak0.pk3',
        where: 'Upload pak0.pk3 from the game’s baseq3 folder. Steam, GOG and CD copies all have it.'
      },
      steam: 'Sign in with the Steam app on your phone. About 510 MB.',
      patch: {
        label: 'Add the free patch',
        text: 'pak0.pk3 is here. The full game also needs id Software’s free 1.32 patch, 31 MB.',
        starting: 'Starting the download…',
        source: 'The full game also needs id Software’s free 1.32 patch: 31 MB, straight from id’s own installer.',
        licence: ID_LICENCE
      }
    }
  },
  modes: [
    mode('q3ffa', 'Everyone for themselves', 'q3ffa'),
    mode('q3tdm', 'Two teams, most frags', 'q3tdm'),
    mode('q3duel', 'One on one, winner stays', 'q3duel'),
    mode('q3ctf', 'Bring their flag home', 'q3ctf')
  ],
  teams: mode => teamsFor(quake3Mode(mode)),
  mapGroups: (maps: readonly string[]) => mapGroups(maps),
  modeOf: (settings: Quake3Settings) => settings.mode,
  // The main process fits the maps to the mode as it checks the settings (config.ts).
  withMode: (settings: Quake3Settings, next: GameMode) => ({ ...settings, mode: quake3Mode(next) })
} as const satisfies Game<'quake3', Quake3Settings>
