// The advertisement's part of a GoldSrc server's controller: the host's own pictures, and how many maps have a spot for
// one. The plugin itself is in the catalog (catalog.ts), and main/advert.ts installs its files.
import fs from 'node:fs'
import path from 'node:path'
import { type AdvertStore, createAdvertStore } from '../../main/advert-store.ts'
import { advertSprite, bundleSpots } from '../../main/advert.ts'
import { AdvertImageError, checkImage, imageToSprite } from '../../shared/advert-image.ts'
import { describeSprite, fromBase64, pictureOf } from '../../shared/advert-picture.ts'
import type { AdvertImage, AdvertPictureInfo, CommonSettings } from '../../shared/types.ts'
import type { ControlHost } from '../driver.ts'
import type { PluginSettings } from './settings.ts'

export type AdvertControl = {
  /** The pictures the host uploaded. */
  pictures: AdvertStore
  /** How many of the game's maps have a spot, or undefined where this build has no spots. */
  maps(): number | undefined
  /** Throws when the settings name a picture that is no longer stored. */
  check(settings: PluginSettings): void
  handlers: {
    advertPicture(input: unknown): AdvertPictureInfo
    advertPreview(hash: unknown): AdvertPictureInfo
  }
}

/** `spots` is the bundle's file with the spots of the game's maps. */
export function advertControl<S extends CommonSettings & PluginSettings>(
  host: ControlHost<S>,
  spots: string
): AdvertControl {
  const { bundle } = host
  const pictures =
    host.adverts ?? createAdvertStore(path.join(host.dir, 'adverts'), () => [pictureOf(host.settings().amxx.options)])
  let count: number | undefined

  /** Turns a picture the page fitted into a sprite, stores it and returns what it looks like. */
  function store(input: unknown): AdvertPictureInfo {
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
  function preview(hash: unknown): AdvertPictureInfo {
    if (hash === '' || hash === undefined) {
      if (!bundle) throw Error('The built-in picture is unavailable in this build.')
      return describeSprite(new Uint8Array(fs.readFileSync(path.join(bundle, advertSprite))))
    }
    const bytes = typeof hash === 'string' ? pictures.read(hash) : undefined
    if (!bytes) throw Error('That picture is no longer stored. Upload it again.')
    return describeSprite(bytes, String(hash))
  }

  return {
    pictures,
    // Read once: the bundle doesn't change while running.
    maps() {
      if (count === undefined && bundle) {
        try {
          count = [...bundleSpots(bundle, spots)].filter(([, list]) => list.length).length
        } catch {
          return undefined
        }
      }
      return count
    },
    check({ amxx }) {
      const picture = pictureOf(amxx.options)
      if (picture && !pictures.has(picture)) throw Error('That picture is no longer stored. Upload it again.')
    },
    handlers: { advertPicture: store, advertPreview: preview }
  }
}
