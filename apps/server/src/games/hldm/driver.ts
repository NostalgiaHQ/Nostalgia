// Half-Life Deathmatch in the main process: Counter-Strike's engine, Xash3D, with Half-Life's own game library
// (library.ts), on Valve's game files, which Counter-Strike's download brings too.
import { install, installed, outdated, updateEngine } from '../../main/runtime.ts'
import { downloadGame, NO_STEAM } from '../cs16/steam.ts'
import type { GameDriver } from '../driver.ts'
import { query, queryPlayers } from '../goldsrc/query.ts'
import { pictureOf } from '../../shared/advert-picture.ts'
import { defaults, validate } from './config.ts'
import { control } from './control.ts'
import { hasGameData } from './game-folder.ts'
import { tellLocalAdmin } from '../goldsrc/plugin-run.ts'
import { plan, refreshConfig } from './launch.ts'
import { logTo, readLog, say } from '../goldsrc/chat.ts'
import * as run from './run.ts'
import type { HldmSettings } from './settings.ts'

export const hldmDriver: GameDriver<HldmSettings, run.HldmNotes> = {
  engine: 'Xash3D',
  mod: 'valve',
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
  query: port => query(port, 'valve'),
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
