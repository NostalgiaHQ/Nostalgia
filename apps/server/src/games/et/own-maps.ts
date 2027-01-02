// Nostalgia's own maps for Wolfenstein: Enemy Territory, one pack each, from the et-v* releases of its map pack
// (github.com/NostalgiaHQ/nostalgia-maps). They come with the engine (engine.ts) and lie beside its pack, where the server
// reads them and players' games get them from it. Each is checked by the size and SHA-256 here. maps.ts has how long a
// match on them lasts.
import fs from 'node:fs'
import path from 'node:path'
import { backupUrl, downloadFirst, pinnedCheck } from '../../main/backup.ts'
import type { PinnedFile } from '../../main/engine-pin.ts'
import type { Log } from '../driver.ts'

export const MAPS_REPOSITORY = 'NostalgiaHQ/nostalgia-maps'

/** A map's name in the game, its pack, and the release that pack is from. */
export type OwnMap = PinnedFile & { map: string; file: string; release: string }

/** The maps this version of Nostalgia Server installs. A new release of one is a new pin here. */
export const OWN_MAPS: readonly OwnMap[] = [
  {
    map: 'siauliai',
    file: 'siauliai.pk3',
    release: 'et-v1.0.0',
    size: 15_566_021,
    sha256: '543ef650b4ee505cbd78e03dcaf6854566fe6d4539085c07a01b5448e70e67e4'
  }
]

/** A release's folder in the backup (src/main/backup.ts). */
export const mapsBackupFolder = (release: string): string => `maps-${release}`

/** A file in the engine folder that says which maps were put there. */
const RECORD = '.nostalgia-et-maps'
const recordOf = (maps: readonly OwnMap[]): string => maps.map(({ file, sha256 }) => `${sha256}  ${file}\n`).join('')

const isFile = (file: string): boolean => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile()

/** The engine folder `root` has `maps` in its folder `packs`, each from the release named here. */
export function mapsInstalled(root: string, packs: string, maps: readonly OwnMap[] = OWN_MAPS): boolean {
  if (!maps.length) return true
  try {
    return (
      fs.readFileSync(path.join(root, RECORD), 'utf8') === recordOf(maps) &&
      maps.every(({ file }) => isFile(path.join(packs, file)))
    )
  } catch {
    return false
  }
}

/** Downloads `maps` into the folder `packs` of the engine folder `root`, unless they are there. */
export async function installMaps(
  root: string,
  packs: string,
  log: Log,
  signal?: AbortSignal,
  maps: readonly OwnMap[] = OWN_MAPS
): Promise<void> {
  if (mapsInstalled(root, packs, maps)) return
  log("Downloading and verifying Nostalgia's own maps…")
  await fs.promises.mkdir(packs, { recursive: true })
  for (const { file, release, size, sha256 } of maps) {
    const urls = [
      `https://github.com/${MAPS_REPOSITORY}/releases/download/${release}/${file}`,
      backupUrl(mapsBackupFolder(release), file)
    ]
    const data = await downloadFirst(file, urls, pinnedCheck({ size, sha256 }), signal)
    // By way of a new file: a server that runs may be reading the old one. It is no .pk3 until it is whole.
    const arriving = path.join(packs, file + '.new')
    await fs.promises.writeFile(arriving, data)
    await fs.promises.rename(arriving, path.join(packs, file))
  }
  await fs.promises.writeFile(path.join(root, RECORD), recordOf(maps))
}

/** Throws when `map` is one of Nostalgia's own and its pack isn't in the folder `packs`. */
export function checkOwnMap(packs: string, map: string): void {
  const own = OWN_MAPS.find(one => one.map === map)
  if (own && !isFile(path.join(packs, own.file)))
    throw Error(`This server doesn't have the map ${map} yet. Update the engine under Game files.`)
}
