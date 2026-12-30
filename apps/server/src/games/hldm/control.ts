// Half-Life Deathmatch's part of a server's controller: its maps, its plugins and admins, and what its pages are told.
import path from 'node:path'
import type { ControlHost, GameControl } from '../driver.ts'
import { halfLifeSpots } from '../../main/advert.ts'
import { adminControl } from '../goldsrc/admin-control.ts'
import { advertControl } from '../goldsrc/advert-control.ts'
import { supported } from '../goldsrc/amxx.ts'
import { keepsLocked } from '../goldsrc/plugins.ts'
import { available } from './amxx.ts'
import { botsAvailable } from './bots.ts'
import { mapsIn } from './game-folder.ts'
import { checkData, plan } from './launch.ts'
import { hasLibrary } from './library.ts'
import { TEAMS } from './options.ts'
import { catalog, required } from './plugins.ts'
import type { HldmSettings } from './settings.ts'

export function control(host: ControlHost<HldmSettings>): GameControl<HldmSettings> {
  const { root, bundle } = host
  const admins = adminControl(
    host,
    'valve',
    TEAMS.map(team => team.id)
  )
  const adverts = advertControl(host, halfLifeSpots)
  return {
    plan: settings => plan(settings, root, bundle, adverts.pictures),
    maps: settings => mapsIn(settings.folder, settings.mode),
    checkMap: (settings, map) => checkData(settings.folder, map),
    served: () => ({ own: path.join(root, 'valve'), pack: null }),
    view: () => ({
      gameLibrary: hasLibrary(root, bundle),
      catalog,
      amxxAvailable: available(bundle),
      advertMaps: adverts.maps(),
      botsAvailable: botsAvailable(bundle)
    }),
    // A profile from before the game had plugins gets them, and one from a release with others gets this one's.
    loaded: (previous, settings) => supported && JSON.stringify(previous.amxx) !== JSON.stringify(settings.amxx),
    incoming(next, input) {
      const current = host.settings()
      if (supported && !keepsLocked(required, current.amxx, next.amxx, input))
        throw Error('AMX Mod X and all locked plugins are required on this server.')
      // The Admins section's switch saves this one, so a form with an older value must not undo it.
      return { ...next, localAdmin: current.localAdmin }
    },
    // The game picks its rules, with teams or without, as it starts, and AMX Mod X its plugins.
    startup: settings => [settings.mode, settings.amxx],
    check(next) {
      adverts.check(next)
      if (next.amxx.enabled && !available(bundle)) throw Error('AMX Mod X is unavailable in this build.')
      if (next.bots.enabled && !(next.amxx.enabled && botsAvailable(bundle)))
        throw Error('This build of Nostalgia Server has no bots for Half-Life.')
    },
    saved: () => adverts.pictures.clean(),
    state: admins.state,
    handlers: { ...admins.handlers, ...adverts.handlers }
  }
}
