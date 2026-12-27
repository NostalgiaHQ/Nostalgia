// Counter-Strike 1.6's part of a server's controller: AMX Mod X and its plugins, the admin plugin's list and the local
// admin switch, YaPB's download, the advertisement pictures, and which maps and files a server has.
import fs from 'node:fs'
import path from 'node:path'
import type { AdvertImage, AdvertPictureInfo, Team } from '../../shared/types.ts'
import { AdvertImageError, checkImage, imageToSprite } from '../../shared/advert-image.ts'
import { describeSprite, fromBase64, pictureOf } from '../../shared/advert-picture.ts'
import { mapsFor } from './maps.ts'
import { adminControl } from '../goldsrc/admin-control.ts'
import { createAdvertStore } from '../../main/advert-store.ts'
import { advertSprite, bundleSpots } from '../../main/advert.ts'
import * as amxx from './amxx.ts'
import { extraMaps, PACK_FILES, runnable } from './map-pack.ts'
import { botsInstalled, installBots } from '../../main/runtime.ts'
import { supported } from '../goldsrc/amxx.ts'
import type { ControlHost, GameControl } from '../driver.ts'
import { checkData, plan } from './launch.ts'
import { modeOf, withMode } from './modes.ts'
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

/** The teams the admin plugin moves players to (native/plugins/nostalgia_admin.sma, oa_team). */
const TEAMS: readonly Team[] = ['T', 'CT', 'SPEC']

export function control(host: ControlHost<Cs16Settings>): GameControl<Cs16Settings> {
  const { root, bundle, pack } = host
  const pictures =
    host.adverts ?? createAdvertStore(path.join(host.dir, 'adverts'), () => [pictureOf(host.settings().amxx.options)])
  const admins = adminControl(host, 'cstrike', TEAMS)
  let spotMaps: number | undefined
  /** How many maps the bundle has advertisement spots for, read once: the bundle doesn't change while running. */
  const advertMaps = (): number | undefined => {
    if (spotMaps === undefined && bundle) {
      try {
        spotMaps = [...bundleSpots(bundle)].filter(([, list]) => list.length).length
      } catch {
        return undefined
      }
    }
    return spotMaps
  }

  /** Turns a picture the page fitted into a sprite, stores it and returns what it looks like. */
  function storePicture(input: unknown): AdvertPictureInfo {
    const data = input as Partial<AdvertImage> | null
    if (typeof data?.data !== 'string') throw new AdvertImageError('The picture needs raw RGBA bytes.')
    let bytes: Uint8Array
    try {
      bytes = fromBase64(data.data)
    } catch {
      throw new AdvertImageError('The picture is not valid.')
    }
    const image = checkImage({ width: data.width, height: data.height, data: bytes })
    const sprite = imageToSprite(image, { dither: data.dither === true })
    return describeSprite(sprite.bytes, pictures.save(sprite.bytes))
  }

  /** A stored picture, or the built-in one for ''. */
  function previewPicture(hash: unknown): AdvertPictureInfo {
    if (hash === '' || hash === undefined) {
      if (!bundle) throw Error('The built-in picture is unavailable in this build.')
      return describeSprite(new Uint8Array(fs.readFileSync(path.join(bundle, advertSprite))))
    }
    const bytes = typeof hash === 'string' ? pictures.read(hash) : undefined
    if (!bytes) throw Error('That picture is no longer stored. Upload it again.')
    return describeSprite(bytes, String(hash))
  }

  return {
    plan: settings => plan(settings, root, bundle, pack(), pictures),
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
      advertMaps: advertMaps()
    }),
    // The plugins a profile names change between releases: the checked list is the one to keep.
    loaded: (previous, settings) => supported && JSON.stringify(previous.amxx) !== JSON.stringify(settings.amxx),
    incoming(next, input) {
      const current = host.settings()
      const data = input as Partial<Cs16Settings>
      if (
        supported &&
        (!data.amxx?.enabled ||
          amxx.required.some(
            id =>
              // A mode change may remove a locked plugin or restore one absent from the previous form.
              current.amxx.plugins.includes(id) && next.amxx.plugins.includes(id) && !data.amxx?.plugins.includes(id)
          ))
      ) {
        throw Error('AMX Mod X and all locked plugins are required on this server.')
      }
      // The Admins section's switch saves this one, so a form with an older value must not undo it.
      return { ...next, localAdmin: current.localAdmin }
    },
    startup: settings => settings.amxx,
    check(next) {
      const picture = pictureOf(next.amxx.options)
      if (picture && !pictures.has(picture)) throw Error('That picture is no longer stored. Upload it again.')
      const plugins = pluginProblem(bundle, next)
      if (plugins) throw Error(plugins)
      if (next.bots.enabled && !botsInstalled(root)) throw Error('Download YaPB to add bots.')
    },
    saved: () => pictures.clean(),
    state: admins.state,
    handlers: {
      installBots: () => (botsInstalled(root) ? host.snapshot() : host.download(installBots)),
      ...admins.handlers,
      advertPicture: input => storePicture(input),
      advertPreview: hash => previewPicture(hash)
    }
  }
}
