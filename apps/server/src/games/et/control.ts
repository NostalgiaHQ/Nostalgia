// Wolfenstein: Enemy Territory's part of a server's controller: its maps, its admins, and what a page that plays on it is
// told.
import crypto from 'node:crypto'
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { deskFile } from '../idtech3/desk-file.ts'
import { openDesk } from '../idtech3/desk.ts'
import { ask } from './bots.ts'
import { installed, modFolder } from './engine.ts'
import { checkData } from './game-folder.ts'
import { plan } from './launch.ts'
import { ALL_MAPS } from './maps.ts'
import { type EtMode, TEAMS } from './modes.ts'
import { checkOwnMap } from './own-maps.ts'
import { playServer } from './play.ts'
import type { EtRun } from './run.ts'
import type { EtSettings } from './settings.ts'

/** The folder in the engine folder whose files players' games may fetch. The server puts none there. */
export const SERVED = 'served'

export function control(host: ControlHost<EtSettings>): GameControl<EtSettings> {
  const { root, bundle } = host
  const run = (): EtRun | null => {
    const now = host.server.run
    return now?.settings.game === 'et' ? (now as EtRun) : null
  }
  /** The settings the server runs with: saved ones reach some of it only at its next start. */
  const running = (): EtSettings => run()?.settings ?? host.settings()
  const desk = openDesk<EtMode>(
    crypto.randomBytes(16).toString('hex'),
    {
      name: 'Enemy Territory',
      teams: () => TEAMS,
      newMatch: 'reset_match',
      // The game's own looks for somebody with that number for a name first.
      moveLine: (slot, team) => `oa_team ${slot} ${team}`,
      // The game reads what a vote is on from the command itself.
      voteLine: (slot, map) => `oa_vote map ${map} ${slot}`,
      // Said, it would be chat from "console".
      newsLine: text => `oa_news ${text}`
    },
    {
      ...deskFile(root),
      running: () => !!run()?.link,
      send: line => run()?.link?.send(line),
      log: message => host.server.log(message),
      mode: () => running().mode,
      map: () => host.server.run?.map ?? running().map,
      maps: () => ALL_MAPS,
      changeMap: map => host.server.changeMap(map),
      bots(what) {
        const now = run()
        if (now) for (const line of ask(now, what)) now.link?.send(line)
      },
      changed: () => host.changed()
    }
  )
  return {
    plan: settings => plan(settings, root, desk, bundle),
    maps: () => [...ALL_MAPS],
    checkMap: ({ folder }, map) => {
      checkData(folder)
      // Without an engine, its install brings them.
      if (installed(root)) checkOwnMap(modFolder(root), map)
    },
    served: () => ({ own: path.join(root, SERVED), pack: null }),
    view: () => ({}),
    site: () => ({
      game: 'et',
      where: { folder: running().folder, root },
      server: playServer({ state: host.server.state, settings: running() }),
      joinPassword: running().joinPassword
    }),
    incoming: next => next,
    // The mode is the game type, which the server reads as it starts.
    startup: settings => settings.mode,
    check: () => {},
    handlers: { admins: () => desk.view(), adminAction: input => desk.act(input) }
  }
}
