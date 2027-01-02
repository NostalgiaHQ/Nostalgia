// Half-Life Deathmatch in the main process: Counter-Strike's engine, Xash3D, with Half-Life's own game library
// (library.ts), on Valve's game files, which Counter-Strike's download brings too. goldsrc/built-game.ts does the rest.
import { halfLifeSpots } from '../../main/advert.ts'
import { downloadGame, NO_STEAM } from '../cs16/steam.ts'
import type { GameRun } from '../driver.ts'
import { builtGame } from '../goldsrc/built-game.ts'
import type { MatchNotes } from '../goldsrc/match-run.ts'
import { botCommands, botsAvailable, botsPrepared, prepareBots, writeBotConfig } from './bots.ts'
import { defaults, validate } from './config.ts'
import { flagFiles, installFlags } from './flags.ts'
import { checkData, hasGameData, mapsIn } from './game-folder.ts'
import { library } from './library.ts'
import { ALL_MAPS, mapsFor } from './maps.ts'
import { type HldmMode, MODE_PLUGINS, TEAM_IDS, TEAMPLAY } from './modes.ts'
import { pluginCvars, ruleCvars, TEAMS } from './options.ts'
import { catalog } from './plugins.ts'
import type { HldmSettings } from './settings.ts'

/** The teams a match has. Without them the game's own list stays, which only a mode with teams reads. */
const teamList = (mode: HldmMode): string => `mp_teamlist "${(TEAM_IDS[mode] ?? TEAM_IDS.hltdm ?? []).join(';')}"`

export type HldmRun = GameRun<HldmSettings, MatchNotes>

export const hldmServer = builtGame<HldmSettings>({
  mod: 'valve',
  name: 'Half-Life',
  library,
  steam: { download: downloadGame, missing: NO_STEAM },
  hasData: hasGameData,
  checkData,
  allMaps: ALL_MAPS,
  maps: ({ mode }) => mapsFor(mode),
  mapsIn: ({ folder, mode }) => mapsIn(folder, mode),
  teams: TEAMS,
  defaults,
  validate,
  ruleCvars,
  pluginCvars,
  config: ({ mode }) => [`mp_teamplay ${TEAMPLAY[mode]}`, teamList(mode), 'allow_spectators 1'],
  // The game reads it just before server.cfg, and makes its teams from the list there is by then.
  files: ({ mode }) => ({ 'game.cfg': teamList(mode) + '\n' }),
  // It picks its rules, with teams or without, before the first map's server.cfg is read.
  args: ({ mode }) => ['+mp_teamplay', String(TEAMPLAY[mode])],
  catalog,
  spots: halfLifeSpots,
  modePlugins: MODE_PLUGINS,
  ready: new Map([
    ['[Nostalgia] Instagib ready', 'nostalgia_instagib'],
    ['[Nostalgia] Last Man Standing ready', 'nostalgia_lastman'],
    ['[Nostalgia] Capture the Flag ready', 'nostalgia_ctf']
  ]),
  extras: {
    files: flagFiles(),
    install(root, bundle, { mode }) {
      if (mode === 'hlctf') installFlags(root, bundle)
    }
  },
  bots: {
    available: botsAvailable,
    prepare: prepareBots,
    prepared: botsPrepared,
    writeConfig: writeBotConfig,
    commands: botCommands
  }
})

export const hldmDriver = hldmServer.driver
