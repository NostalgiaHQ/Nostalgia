// Half-Life Deathmatch's part of a server's controller.
import { halfLifeSpots } from '../../main/advert.ts'
import type { ControlHost, GameControl } from '../driver.ts'
import { builtControl } from '../goldsrc/built-control.ts'
import { available } from './amxx.ts'
import { botsAvailable } from './bots.ts'
import { checkData, mapsIn } from './game-folder.ts'
import { plan } from './launch.ts'
import { library } from './library.ts'
import { TEAMS } from './options.ts'
import { catalog } from './plugins.ts'
import type { HldmSettings } from './settings.ts'

export const control = (host: ControlHost<HldmSettings>): GameControl<HldmSettings> =>
  builtControl<HldmSettings>(host, {
    mod: 'valve',
    name: 'Half-Life',
    library,
    catalog,
    spots: halfLifeSpots,
    teams: TEAMS,
    plan,
    mapsIn: settings => mapsIn(settings.folder, settings.mode),
    checkData,
    available,
    botsAvailable
  })
