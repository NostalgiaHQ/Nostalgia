// Half-Life Deathmatch's part of a server's controller: its maps, and what its pages are told.
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { mapsIn } from './game-folder.ts'
import { checkData, plan } from './launch.ts'
import { hasLibrary } from './library.ts'
import type { HldmSettings } from './settings.ts'

export function control({ root, bundle }: ControlHost<HldmSettings>): GameControl<HldmSettings> {
  return {
    plan: settings => plan(settings, root, bundle),
    maps: settings => mapsIn(settings.folder),
    checkMap: (settings, map) => checkData(settings.folder, map),
    served: () => ({ own: path.join(root, 'valve'), pack: null }),
    view: () => ({ gameLibrary: hasLibrary(root, bundle) }),
    incoming: next => next,
    // The game picks its rules, with teams or without, as it starts.
    startup: settings => settings.mode,
    check: () => {},
    handlers: {}
  }
}
