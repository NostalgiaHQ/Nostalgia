// Day of Defeat in the main process: Counter-Strike's engine, Xash3D, with the game's own library (library.ts), on
// Valve's game files, which need a folder of their own.
import { install, installed, outdated, updateEngine } from '../../main/runtime.ts'
import type { GameDriver } from '../driver.ts'
import { logTo, readLog, say } from '../goldsrc/chat.ts'
import { query, queryPlayers } from '../goldsrc/query.ts'
import { defaults, validate } from './config.ts'
import { control } from './control.ts'
import { hasGameData } from './game-folder.ts'
import { plan, writeConfig } from './launch.ts'
import * as run from './run.ts'
import type { DodSettings } from './settings.ts'
import { downloadGame, NO_STEAM } from './steam.ts'

export const dodDriver: GameDriver<DodSettings, run.DodNotes> = {
  engine: 'Xash3D',
  mod: 'dod',
  runtime: { installed, outdated, install, update: updateEngine },
  canDownload: steam => !!steam,
  noDownload: NO_STEAM,
  download: (steam, ...rest) => (steam ? downloadGame(steam, ...rest) : Promise.reject(Error(NO_STEAM))),
  control,
  defaults,
  validate,
  refresh: writeConfig,
  plan: (data, root, bundle) => plan(data, root, bundle),
  query: port => query(port, 'dod'),
  players: queryPlayers,
  hasData: hasGameData,
  begin: run.begin,
  chat: { logTo, heard: (_run, line) => readLog(line), say },
  heard: run.heard,
  configure: run.configure,
  downloadFrom: url => `sv_downloadurl "${url}"`,
  changeMap: (current, map) => run.changeMap(current, map),
  commands: run.commands,
  mapChanged: run.mapChanged,
  online: run.online,
  rotate: (current, due, _pack, tools) => run.rotate(current, due, tools)
}
