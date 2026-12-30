// Day of Defeat's part of a server's controller. The bundle has no plugins and no bots for the game.
import type { ControlHost, GameControl } from '../driver.ts'
import { builtControl } from '../goldsrc/built-control.ts'
import { checkData, mapsIn } from './game-folder.ts'
import { plan } from './launch.ts'
import { library } from './library.ts'
import type { DodSettings } from './settings.ts'

export const control = (host: ControlHost<DodSettings>): GameControl<DodSettings> =>
  builtControl<DodSettings>(host, {
    mod: 'dod',
    name: 'Day of Defeat',
    library,
    catalog: [],
    spots: 'adverts/dod.ini',
    teams: [],
    plan,
    mapsIn: settings => mapsIn(settings.folder),
    checkData,
    available: () => false,
    botsAvailable: () => false
  })
