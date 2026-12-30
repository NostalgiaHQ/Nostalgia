// Day of Defeat in the main process: Counter-Strike's engine, Xash3D, with the game's own library (library.ts), on
// Valve's game files, which need a folder of their own.
import { install, installed, outdated, updateEngine } from '../../main/runtime.ts'
import { pictureOf } from '../../shared/advert-picture.ts'
import type { GameDriver } from '../driver.ts'
import { logTo, readLog, say } from '../goldsrc/chat.ts'
import { tellLocalAdmin } from '../goldsrc/plugin-run.ts'
import { query, queryPlayers } from '../goldsrc/query.ts'
import { defaults, validate } from './config.ts'
import { control } from './control.ts'
import { hasGameData } from './game-folder.ts'
import { plan, refreshConfig } from './launch.ts'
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
  refresh: refreshConfig,
  pictures: settings => [pictureOf(settings.amxx.options)],
  plan: (data, root, bundle, _pack, pictures) => plan(data, root, bundle, pictures),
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
  answered: tellLocalAdmin,
  rotate: (current, due, _pack, tools) => run.rotate(current, due, tools)
}
