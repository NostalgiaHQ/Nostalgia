// Quake III Arena's part of a server's controller: which maps its files have, and what its pages are told.
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { editionIn } from './game-folder.ts'
import { checkData, modeProblem, plan } from './launch.ts'
import { mapsFor } from './maps.ts'
import { playServer } from './play.ts'
import { editionPlayed } from './run.ts'
import type { Quake3Settings } from './settings.ts'
import { siteContent } from './site.ts'

/** The folder in the engine folder whose files players' games may fetch. The server puts none there. */
export const SERVED = 'served'

export function control(host: ControlHost<Quake3Settings>): GameControl<Quake3Settings> {
  const { root } = host
  /** The settings the server runs with: saved ones reach some of it only at its next start. */
  const running = (): Quake3Settings => {
    const started = host.server.run?.settings
    return started?.game === 'quake3' ? started : host.settings()
  }
  const edition = (folder = running().folder) => editionPlayed(host.server.run, folder)
  return {
    plan: settings => plan(settings, root),
    maps: settings => mapsFor(settings.mode, edition(settings.folder)),
    checkMap: (settings, map) => checkData(settings.folder, map, edition(settings.folder)),
    served: () => ({ own: path.join(root, SERVED), pack: null }),
    view: () => ({ edition: edition() }),
    stale: () => {
      const next = editionIn(running().folder)
      return !!host.server.run && next !== null && edition() !== next
    },
    status: () => ({ edition: edition() ?? undefined }),
    site: () =>
      siteContent({
        // Where players get the files is the host's word from the moment it is saved, not from the next start.
        where: () => ({
          folder: running().folder,
          root,
          edition: edition(),
          playerFiles: host.settings().playerFiles
        }),
        running: () =>
          playServer({
            state: host.server.state,
            settings: { ...running(), playerFiles: host.settings().playerFiles },
            edition: edition()
          })
      }),
    incoming: next => next,
    // The mode is the game type, which the server reads as it starts.
    startup: settings => settings.mode,
    check(next) {
      const problem = modeProblem(next)
      if (problem) throw Error(problem)
    },
    handlers: {}
  }
}
