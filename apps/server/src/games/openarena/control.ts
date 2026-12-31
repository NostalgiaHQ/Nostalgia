// OpenArena's part of a server's controller: its maps and its admins. The site has no OpenArena servers on its list, and
// no page plays on them, so it says nothing for either.
import crypto from 'node:crypto'
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { deskFile } from '../idtech3/desk-file.ts'
import { openDesk } from '../idtech3/desk.ts'
import { ask } from './bots.ts'
import { checkData, plan } from './launch.ts'
import { mapsFor } from './maps.ts'
import { type OpenArenaMode, teamsFor } from './modes.ts'
import type { OpenArenaRun } from './run.ts'
import type { OpenArenaSettings } from './settings.ts'

/** The folder in the engine folder whose files players' games may fetch. The server puts none there. */
export const SERVED = 'served'

export function control(host: ControlHost<OpenArenaSettings>): GameControl<OpenArenaSettings> {
  const { root } = host
  /** The settings the server runs with: saved ones reach some of it only at its next start. */
  const running = (): OpenArenaSettings => {
    const started = host.server.run?.settings
    return started?.game === 'openarena' ? started : host.settings()
  }
  const desk = openDesk<OpenArenaMode>(
    crypto.randomBytes(16).toString('hex'),
    { name: 'OpenArena', teams: teamsFor, newMatch: 'map_restart 0' },
    {
      ...deskFile(root),
      running: () => !!host.server.run?.link,
      send: line => host.server.run?.link?.send(line),
      log: message => host.server.log(message),
      mode: () => running().mode,
      map: () => host.server.run?.map ?? running().map,
      maps: () => mapsFor(running().mode),
      changeMap: map => host.server.changeMap(map),
      bots(what) {
        const { run } = host.server
        if (run?.settings.game === 'openarena') for (const line of ask(run as OpenArenaRun, what)) run.link?.send(line)
      },
      changed: () => host.changed()
    }
  )
  return {
    plan: settings => plan(settings, root, desk),
    maps: ({ mode }) => mapsFor(mode),
    checkMap: ({ folder }) => checkData(folder),
    served: () => ({ own: path.join(root, SERVED), pack: null }),
    view: () => ({}),
    incoming: next => next,
    // The mode is the game type, which the server reads as it starts.
    startup: settings => settings.mode,
    check: () => {},
    handlers: { admins: () => desk.view(), adminAction: input => desk.act(input) }
  }
}
