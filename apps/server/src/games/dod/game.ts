// Day of Defeat as the pages show it. Its main-process side is driver.ts.
import { type GameMode, MODE_NAMES } from '../../shared/modes.ts'
import type { Game } from '../game.ts'
import { mapGroups } from './maps.ts'
import { dodMode, rulesFor } from './modes.ts'
import { TEAMS } from './options.ts'
import type { DodSettings } from './settings.ts'

export const dod = {
  id: 'dod',
  name: 'Day of Defeat',
  port: 27015,
  slots: 24,
  sections: ['roster', 'chat', 'terminal', 'rotation', 'rules', 'bots', 'plugins', 'admins', 'general'],
  publicList: "Xash3D's master servers",
  files: {
    own: 'a folder that holds valve and dod',
    // Steam keeps one game's files in a folder, so this download can't share Counter-Strike's.
    engine: "Xash3D FWGS, Day of Defeat's game library, YaPB bots and AMX Mod X.",
    download: {
      label: 'Download from Steam',
      text: 'About 1 GB from Valve, with Half-Life’s files. Downloaded once for every Day of Defeat server.',
      starting: 'Starting Steam…'
    }
  },
  modes: [
    {
      id: 'dodobj',
      name: MODE_NAMES.dodobj,
      text: 'Flags, charges and tanks, as each map has them',
      picture: 'dodobj'
    },
    { id: 'dodtdm', name: MODE_NAMES.dodtdm, text: 'No flags, quick returns, kills win', picture: 'dodtdm' },
    {
      id: 'dodsnipers',
      name: MODE_NAMES.dodsnipers,
      text: 'The maps’ flags, scoped rifles only',
      picture: 'dodsnipers'
    },
    {
      id: 'dodrealism',
      name: MODE_NAMES.dodrealism,
      text: 'Friendly fire, no crosshair, black when you fall',
      picture: 'dodrealism'
    }
  ],
  teams: () => TEAMS,
  mapGroups: (maps: readonly string[]) => mapGroups(maps),
  modeOf: (settings: DodSettings) => settings.mode,
  withMode: (settings: DodSettings, next: GameMode) => {
    const mode = dodMode(next)
    return { ...settings, mode, rules: rulesFor(settings.rules, settings.mode, mode) }
  }
} as const satisfies Game<'dod', DodSettings>
