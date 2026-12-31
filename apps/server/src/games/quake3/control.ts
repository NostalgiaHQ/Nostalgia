// Quake III Arena's part of a server's controller: which maps its files have, its admins, and what its pages are told.
import crypto from 'node:crypto'
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { deskFile } from '../idtech3/desk-file.ts'
import { ask } from './bots.ts'
import { openDesk } from './desk.ts'
import { editionIn } from './game-folder.ts'
import { checkData, modeProblem, plan } from './launch.ts'
import { mapsFor } from './maps.ts'
import { playServer } from './play.ts'
import { editionPlayed, type Quake3Run } from './run.ts'
import type { Quake3Settings } from './settings.ts'

/** The folder in the engine folder whose files players' games may fetch. The server puts none there. */
export const SERVED = 'served'

export function control(host: ControlHost<Quake3Settings>): GameControl<Quake3Settings> {
  const { root, bundle } = host
  /** The settings the server runs with: saved ones reach some of it only at its next start. */
  const running = (): Quake3Settings => {
    const started = host.server.run?.settings
    return started?.game === 'quake3' ? started : host.settings()
  }
  const edition = (folder = running().folder) => editionPlayed(host.server.run, folder)
  const maps = (settings: Quake3Settings) => mapsFor(settings.mode, edition(settings.folder))
  const desk = openDesk(crypto.randomBytes(16).toString('hex'), {
    ...deskFile(root),
    running: () => !!host.server.run?.link,
    send: line => host.server.run?.link?.send(line),
    log: message => host.server.log(message),
    mode: () => running().mode,
    map: () => host.server.run?.map ?? running().map,
    maps: () => maps(running()),
    changeMap: map => host.server.changeMap(map),
    bots(what) {
      const { run } = host.server
      if (run?.settings.game === 'quake3') for (const line of ask(run as Quake3Run, what)) run.link?.send(line)
    },
    changed: () => host.changed()
  })
  return {
    plan: settings => plan(settings, root, desk, bundle),
    maps,
    checkMap: (settings, map) => checkData(settings.folder, map, edition(settings.folder)),
    served: () => ({ own: path.join(root, SERVED), pack: null }),
    view: () => ({ edition: edition() }),
    stale: () => {
      const next = editionIn(running().folder)
      return !!host.server.run && next !== null && edition() !== next
    },
    status: () => ({ edition: edition() ?? undefined }),
    site: () => {
      // Where players get the files is the host's word from the moment it is saved, not from the next start.
      const { playerFiles } = host.settings()
      return {
        game: 'quake3',
        where: { folder: running().folder, root, edition: edition(), playerFiles },
        server: playServer({
          state: host.server.state,
          settings: { ...running(), playerFiles },
          edition: edition()
        }),
        joinPassword: running().joinPassword
      }
    },
    incoming: next => next,
    // The mode is the game type, which the server reads as it starts.
    startup: settings => settings.mode,
    check(next) {
      const problem = modeProblem(next)
      if (problem) throw Error(problem)
    },
    handlers: { admins: () => desk.view(), adminAction: input => desk.act(input) }
  }
}
