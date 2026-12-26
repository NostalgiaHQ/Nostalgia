// Quake III Arena in the main process: ioquake3's dedicated server (engine.ts), asked about itself with the game's own
// status query (query.ts), on the full game's files or the free demo's (game-folder.ts).
import type { GameDriver } from '../driver.ts'
import { defaults, validate } from './config.ts'
import { control } from './control.ts'
import { engine } from './engine.ts'
import { hasGameData } from './game-folder.ts'
import { modeProblem, plan } from './launch.ts'
import { query, queryPlayers } from './query.ts'
import * as run from './run.ts'
import type { Quake3Settings } from './settings.ts'

/** The full game is sold, and the demo's download isn't hosted by Frag16: the host brings the files. */
export const NO_DOWNLOAD =
  "Frag16 Server can't download Quake III Arena's files. Copy baseq3 from your own copy of the game, or demoq3 from " +
  'the free demo, into the game folder.'

export const quake3Driver: GameDriver<Quake3Settings, run.Quake3Notes> = {
  engine: 'ioquake3',
  ownPlayOnly: true,
  runtime: engine,
  canDownload: () => false,
  noDownload: NO_DOWNLOAD,
  download: () => Promise.reject(Error(NO_DOWNLOAD)),
  control,
  problem: modeProblem,
  defaults,
  validate,
  // The server reads no file of settings again: what a save changes reaches it through its console (run.configure).
  refresh: () => {},
  plan: (data, root) => plan(data, root),
  query,
  players: queryPlayers,
  hasData: hasGameData,
  begin: run.begin,
  heard: () => {},
  configure: run.configure,
  // Players' games get the files they lack from the play page's host, not from an address the server names.
  downloadFrom: () => '',
  changeMap: (current, map) => run.changeMap(current, map),
  commands: run.commands,
  mapChanged: run.mapChanged,
  online: (current, players) => run.online(current, players),
  rotate: (current, due, _pack, tools) => run.rotate(current, due, tools)
}
