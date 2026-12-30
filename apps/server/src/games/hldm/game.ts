// Half-Life Deathmatch as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game, ModeInfo } from '../game.ts'
import { mapGroups } from './maps.ts'
import { type HldmMode, hldmMode, rulesFor } from './modes.ts'
import { teamsFor } from './options.ts'
import type { HldmSettings } from './settings.ts'

const mode = (id: HldmMode, text: string): ModeInfo => ({ id, name: MODE_NAMES[id], text, picture: id })

export const hldm = {
  id: 'hldm',
  name: 'Half-Life Deathmatch',
  port: 27015,
  slots: 16,
  sections: ['roster', 'chat', 'terminal', 'rotation', 'rules', 'bots', 'plugins', 'admins', 'general'],
  publicList: "Xash3D's master servers",
  files: {
    own: 'a folder that holds valve',
    // Counter-Strike is a mod of Half-Life: its folder has Half-Life's files, and its download brings them.
    sharedWith: 'cs16',
    engine: "Xash3D FWGS, Half-Life's game library, jk_botti bots and AMX Mod X.",
    download: {
      label: 'Download from Steam',
      text: 'About 600 MB from Valve, with Counter-Strike’s files. Downloaded once for every server of both games.',
      starting: 'Starting Steam…'
    }
  },
  modes: [
    mode('hlffa', 'Everyone for themselves'),
    mode('hltdm', 'Soldiers against scientists'),
    mode('hlinstagib', 'One hit kills'),
    mode('hllms', 'One life a round'),
    mode('hlctf', 'Steal theirs, guard yours')
  ],
  teams: (running: GameMode) => teamsFor(hldmMode(running)),
  mapGroups: (maps: readonly string[]) => mapGroups(maps),
  modeOf: (settings: HldmSettings) => settings.mode,
  // The main process fits the maps to the mode as it checks the settings (config.ts).
  withMode: (settings: HldmSettings, next: GameMode) => {
    const mode = hldmMode(next)
    return { ...settings, mode, rules: rulesFor(settings.rules, settings.mode, mode) }
  }
} as const satisfies Game<'hldm', HldmSettings>
