// Wolfenstein: Enemy Territory in the main process: ET: Legacy's dedicated server (engine.ts) on the game's own free files
// (download.ts), asked about itself with the game's status query (idtech3/query.ts) and told what to do through its
// remote console (main/rcon.ts).
import type { GameDriver } from '../driver.ts'
import { plainName, query, queryPlayers } from '../idtech3/query.ts'
import { heard, say, silent } from './chat.ts'
import { defaults, validate } from './config.ts'
import { control } from './control.ts'
import { downloadGame } from './download.ts'
import { engine } from './engine.ts'
import { hasGameData } from './game-folder.ts'
import { plan, refreshConfig } from './launch.ts'
import { plainLine } from './lines.ts'
import * as run from './run.ts'
import type { EtSettings } from './settings.ts'

export const etDriver: GameDriver<EtSettings, run.EtNotes> = {
  engine: 'ET: Legacy',
  runtime: engine,
  canDownload: () => true,
  download: (_steam, ...rest) => downloadGame(...rest),
  control,
  defaults,
  validate,
  refresh: refreshConfig,
  plan: (data, root, bundle) => plan(data, root, undefined, bundle),
  query,
  players: queryPlayers,
  hasData: hasGameData,
  begin: run.begin,
  plainLine,
  // The game's colours tell a message from a line that only looks like one (chat.ts), so they are still there.
  shownLine: plainName,
  chat: { heard, say, silent },
  heard: (current, line) => run.heard(current, line),
  configure: run.configure,
  // Players' games get the files they lack from the play page's host, not from an address the server names.
  downloadFrom: () => '',
  changeMap: (current, map) => run.changeMap(current, map),
  // It doesn't stop in the middle of loading a map, and with bots that takes a few seconds.
  stopLimit: 5000,
  commands: run.commands,
  // Its own lines say so sooner (run.ts, heard).
  mapChanged: () => {},
  online: (current, players) => run.online(current, players),
  rotate: (current, due, _pack, tools) => run.rotate(current, due, tools)
}
