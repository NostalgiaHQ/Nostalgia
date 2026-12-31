// Wolfenstein: Enemy Territory's part of a server's controller: its maps, those the host keeps out, and what a page that plays
// on it is told.
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { deskFile } from '../idtech3/desk-file.ts'
import { openBans } from './bans.ts'
import { checkData } from './game-folder.ts'
import { plan } from './launch.ts'
import { ALL_MAPS } from './maps.ts'
import { playServer } from './play.ts'
import type { EtRun } from './run.ts'
import type { EtSettings } from './settings.ts'

/** The folder in the engine folder whose files players' games may fetch. The server puts none there. */
export const SERVED = 'served'

export function control(host: ControlHost<EtSettings>): GameControl<EtSettings> {
  const { root } = host
  const run = (): EtRun | null => {
    const now = host.server.run
    return now?.settings.game === 'et' ? (now as EtRun) : null
  }
  /** The settings the server runs with: saved ones reach some of it only at its next start. */
  const running = (): EtSettings => run()?.settings ?? host.settings()
  const bans = openBans({
    ...deskFile(root),
    running: () => !!run()?.link,
    send: line => run()?.link?.send(line),
    log: message => host.server.log(message),
    // A server has no notes until its command line is made.
    clients: () => (run()?.notes as EtRun['notes'] | undefined)?.clients ?? new Map(),
    changed: () => host.changed()
  })
  return {
    plan: settings => plan(settings, root, bans),
    maps: () => [...ALL_MAPS],
    checkMap: ({ folder }) => checkData(folder),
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
    handlers: { admins: () => bans.view(), adminAction: input => bans.act(input) }
  }
}
