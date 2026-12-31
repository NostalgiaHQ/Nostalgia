// OpenArena in the main process: ioquake3's dedicated server with OpenArena's game code (engine.ts), asked about itself
// with the status query of every id Tech 3 game (idtech3/query.ts), on the game's files as Nostalgia packs them.
import type { GameDriver } from '../driver.ts'
import { heard } from '../idtech3/chat.ts'
import { query, queryPlayers } from '../idtech3/query.ts'
import { say } from '../idtech3/say.ts'
import { defaults, validate } from './config.ts'
import { control } from './control.ts'
import { downloadPacks } from './download.ts'
import { engine } from './engine.ts'
import { hasGameData } from './game-folder.ts'
import { plan, refreshConfig } from './launch.ts'
import * as run from './run.ts'
import type { OpenArenaSettings } from './settings.ts'

export const openArenaDriver: GameDriver<OpenArenaSettings, run.OpenArenaNotes> = {
  engine: 'ioquake3',
  runtime: engine,
  // The game is free for everyone, so any host can.
  canDownload: () => true,
  download: (_steam, ...rest) => downloadPacks(...rest),
  control,
  defaults,
  validate,
  refresh: refreshConfig,
  plan: (data, root) => plan(data, root),
  query,
  players: queryPlayers,
  hasData: hasGameData,
  begin: run.begin,
  chat: { heard, say },
  heard: ({ notes }, line) => notes.desk?.heard(line),
  configure: run.configure,
  // Players' games get the files they lack from the play page's host, not from an address the server names.
  downloadFrom: () => '',
  changeMap: (current, map) => run.changeMap(current, map),
  commands: run.commands,
  mapChanged: run.mapChanged,
  online: (current, players) => run.online(current, players),
  rotate: (current, due, _pack, tools) => run.rotate(current, due, tools)
}
