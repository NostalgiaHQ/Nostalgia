// Counter-Strike 1.6's part of a server's controller: AMX Mod X and its plugins, the admin plugin's list and the local
// admin switch, YaPB's download, the advertisement pictures, and which maps and files a server has.
import path from 'node:path'
import { mapsFor } from './maps.ts'
import { adminControl } from '../goldsrc/admin-control.ts'
import { advertControl } from '../goldsrc/advert-control.ts'
import { advertSpots } from '../../main/advert.ts'
import * as amxx from './amxx.ts'
import { extraMaps, PACK_FILES, runnable } from './map-pack.ts'
import { botsInstalled, installBots } from '../../main/runtime.ts'
import { supported } from '../goldsrc/amxx.ts'
import { keepsLocked } from '../goldsrc/plugins.ts'
import type { ControlHost, GameControl } from '../driver.ts'
import { checkData, plan } from './launch.ts'
import { modeOf, withMode } from './modes.ts'
import { TEAMS } from './options.ts'
import type { Cs16Settings } from './settings.ts'

/** Why AMX Mod X settings can't run with this bundle, if they can't: it lacks AMX Mod X or a chosen plugin. */
export function pluginProblem(
  bundle: string | null,
  { amxx: settings }: Pick<Cs16Settings, 'amxx'>
): string | undefined {
  if (!settings.enabled) return undefined
  if (!amxx.available(bundle)) return 'AMX Mod X is unavailable in this build.'
  const missing = amxx.unavailable(bundle, settings.plugins)
  return missing && `${missing.name} is not in this build yet.`
}

/** Why a new server can't run its mode in this build: the bundle lacks the mode's plugin. */
export function modeProblem(settings: Cs16Settings, bundle: string | null): string | undefined {
  const plugin = withMode([], modeOf(settings))
  if (!settings.amxx.enabled || !plugin.length || amxx.available(bundle, plugin)) return undefined
  return `${amxx.catalog.find(entry => entry.id === plugin[0])?.name} is not in this build.`
}

export function control(host: ControlHost<Cs16Settings>): GameControl<Cs16Settings> {
  const { root, bundle, pack } = host
  const adverts = advertControl(host, advertSpots)
  const admins = adminControl(
    host,
    'cstrike',
    TEAMS.map(team => team.id)
  )

  return {
    plan: settings => plan(settings, root, bundle, pack(), adverts.pictures),
    maps: settings => runnable(mapsFor(modeOf(settings), extraMaps(pack())), pack()),
    checkMap: (settings, map) => checkData(settings.folder, map, pack()),
    served: folder => ({
      own: path.join(root, 'cstrike'),
      pack: folder,
      packFiles: folder ? path.join(folder, PACK_FILES) : undefined
    }),
    view: () => ({
      catalog: amxx.catalog,
      amxxAvailable: amxx.available(bundle),
      gamedataMismatch: amxx.gamedataMismatch(root, bundle),
      botsInstalled: botsInstalled(root),
      advertMaps: adverts.maps()
    }),
    // The plugins a profile names change between releases: the checked list is the one to keep.
    loaded: (previous, settings) => supported && JSON.stringify(previous.amxx) !== JSON.stringify(settings.amxx),
    incoming(next, input) {
      const current = host.settings()
      if (supported && !keepsLocked(amxx.required, current.amxx, next.amxx, input))
        throw Error('AMX Mod X and all locked plugins are required on this server.')
      // The Admins section's switch saves this one, so a form with an older value must not undo it.
      return { ...next, localAdmin: current.localAdmin }
    },
    startup: settings => settings.amxx,
    check(next) {
      adverts.check(next)
      const plugins = pluginProblem(bundle, next)
      if (plugins) throw Error(plugins)
      if (next.bots.enabled && !botsInstalled(root)) throw Error('Download YaPB to add bots.')
    },
    saved: () => adverts.pictures.clean(),
    state: admins.state,
    handlers: {
      installBots: () => (botsInstalled(root) ? host.snapshot() : host.download(installBots)),
      ...admins.handlers,
      ...adverts.handlers
    }
  }
}
