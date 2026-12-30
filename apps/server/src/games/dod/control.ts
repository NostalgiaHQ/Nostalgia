// Day of Defeat's part of a server's controller.
import { dodSpots } from '../../main/advert.ts'
import type { ControlHost, GameControl } from '../driver.ts'
import { builtControl } from '../goldsrc/built-control.ts'
import { available } from './amxx.ts'
import { botsAvailable } from './bots.ts'
import { checkData, mapsIn } from './game-folder.ts'
import { plan } from './launch.ts'
import { library } from './library.ts'
import { TEAMS } from './options.ts'
import { catalog } from './plugins.ts'
import type { DodSettings } from './settings.ts'

export const control = (host: ControlHost<DodSettings>): GameControl<DodSettings> =>
  builtControl<DodSettings>(host, {
    mod: 'dod',
    name: 'Day of Defeat',
    library,
    catalog,
    spots: dodSpots,
    teams: TEAMS,
    plan,
    mapsIn: settings => mapsIn(settings.folder),
    checkData,
    available,
    botsAvailable
  })
