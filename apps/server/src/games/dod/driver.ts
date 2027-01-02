// Day of Defeat in the main process: Counter-Strike's engine, Xash3D, with the game's own library (library.ts), on
// Valve's game files, which need a folder of their own. goldsrc/built-game.ts does the rest.
import { dodSpots } from '../../main/advert.ts'
import type { GameRun } from '../driver.ts'
import { builtGame } from '../goldsrc/built-game.ts'
import type { MatchNotes } from '../goldsrc/match-run.ts'
import { botCommands, botsAvailable, botsPrepared, prepareBots, writeBotConfig } from './bots.ts'
import { defaults, validate } from './config.ts'
import { checkData, hasGameData, mapsIn } from './game-folder.ts'
import { library } from './library.ts'
import { ALL_MAPS, mapsFor } from './maps.ts'
import { MODE_PLUGINS } from './modes.ts'
import { pluginCvars, ruleCvars, TEAMS } from './options.ts'
import { catalog } from './plugins.ts'
import type { DodSettings } from './settings.ts'
import { downloadGame, NO_STEAM } from './steam.ts'

export type DodRun = GameRun<DodSettings, MatchNotes>

export const dodServer = builtGame<DodSettings>({
  mod: 'dod',
  name: 'Day of Defeat',
  library,
  steam: { download: downloadGame, missing: NO_STEAM },
  hasData: hasGameData,
  checkData,
  allMaps: ALL_MAPS,
  maps: ({ mode }) => mapsFor(mode),
  mapsIn: ({ folder }) => mapsIn(folder),
  teams: TEAMS,
  defaults,
  validate,
  ruleCvars,
  pluginCvars,
  // After server.cfg the game reads Valve's own <map>.cfg from its files: it holds only what the map itself needs, the
  // classes it allows and whether rocket launchers lie on it.
  config: () => ['mp_allowspectators 1'],
  catalog,
  spots: dodSpots,
  // Marks that tell the page's scoreboard who is a bot, which YaPB doesn't make, and the killer's distance and health
  // for whoever dies.
  pagePlugins: ['nostalgia_bots', 'nostalgia_killer'],
  modePlugins: MODE_PLUGINS,
  ready: new Map([
    ['[Nostalgia] Team Deathmatch ready', 'nostalgia_dodtdm'],
    ['[Nostalgia] Realism ready', 'nostalgia_realism']
  ]),
  bots: {
    available: botsAvailable,
    prepare: prepareBots,
    prepared: botsPrepared,
    writeConfig: writeBotConfig,
    commands: botCommands
  }
})

export const dodDriver = dodServer.driver
