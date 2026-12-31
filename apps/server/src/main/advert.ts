// The advertisement plugin's files. native/plugins/nostalgia_advert.sma precaches its picture while the server loads, before
// amxx.cfg runs, so it reads a file prepare() wrote (configs/nostalgia_advert.ini) rather than console variables.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { parseSpots, spotLine, SpotsError, spotsFor, type SpotsByMap, writeSpots } from '../shared/advert-spots.ts'
import { readSprite } from '../shared/sprite.ts'

/** The plugin's catalog id. */
export const advertId = 'nostalgia_advert'
/** The placeholder sprite, and the spots on each game's maps, in the AMX Mod X bundle. */
export const advertSprite = 'sprites/nostalgia_advert.spr'
export const advertSpots = 'adverts/spots.ini'
export const halfLifeSpots = 'adverts/halflife.ini'
export const dodSpots = 'adverts/dod.ini'
export const quake3Spots = 'adverts/quake3.ini'
export const etSpots = 'adverts/et.ini'
/** The plugin's file under amxmodx/configs. */
export const advertConfig = 'nostalgia_advert.ini'

const SPRITE_PREFIX = 'nostalgia_ad_'
const spritePattern = /^nostalgia_ad_[0-9a-f]{8}\.spr$/

/** The bundle files the plugin needs on a Counter-Strike server. */
export const advertFiles = [advertSprite, advertSpots]

/** The placement editor's plugin file, which only a server started with NOSTALGIA_ADVERT_EDITOR=1 installs. */
export const advertEditorPlugin = 'nostalgia_advert_editor.amxx'
/** The spots the editor saves, under amxmodx in the addons folder: a section per map, in the format of spots.ini. */
export const advertSavedSpots = 'amxmodx/data/nostalgia_advert_spots.ini'
const SAVED_HEADER = 'Spots saved by the advertisement editor (/ad). Merge them into the repo with adverts:import.'

/** Whether the placement editor is on: a development switch, read from the environment of the app or the container. */
export const advertEditor = (env: NodeJS.ProcessEnv = process.env): boolean => env.NOSTALGIA_ADVERT_EDITOR === '1'

/**
 * The repo's spots with the editor's saved ones over them: a saved map replaces the repo's, and a saved map with no
 * spots (all deleted in the editor) has none. Maps the editor never saved are kept.
 */
export function mergeSpots(repo: SpotsByMap, saved: SpotsByMap): SpotsByMap {
  const merged: SpotsByMap = new Map([...repo].map(([map, list]) => [map, [...list]]))
  for (const [map, list] of saved) {
    if (list.length) merged.set(map, [...list])
    else merged.delete(map)
  }
  return merged
}

/** The spots saved in an engine's addons folder: none without the file. A file that can't be read throws. */
export function readSavedSpots(addons: string): SpotsByMap {
  const file = path.join(addons, advertSavedSpots)
  return fs.existsSync(file) ? parseSpots(fs.readFileSync(file, 'utf8')) : new Map()
}

/**
 * Fills the editor's saved file with the repo's spots for every map it has no section for, and returns what it holds.
 * A saved file that can't be read is kept as `.broken` and started again.
 */
export function seedSavedSpots(addons: string, repo: SpotsByMap): SpotsByMap {
  const file = path.join(addons, advertSavedSpots)
  let saved: SpotsByMap
  try {
    saved = readSavedSpots(addons)
  } catch (error) {
    if (!(error instanceof SpotsError)) throw error
    fs.renameSync(file, file + '.broken')
    saved = new Map()
  }
  const missing = [...repo].filter(([map]) => !saved.has(map))
  if (!missing.length) return saved
  const seeded: SpotsByMap = new Map([...saved, ...missing])
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, writeSpots(seeded, SAVED_HEADER, true))
  return seeded
}

/** The name a sprite is installed under: clients cache sprites by name, so a changed picture needs a changed name. */
export function spriteName(bytes: Uint8Array): string {
  return `${SPRITE_PREFIX}${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.spr`
}

/**
 * The plugin's file: the sprite, its size in pixels, and under each map's `[name]` the spots on it. The plugin reads the
 * section of the map it runs.
 */
export function advertConfigText(sprite: string, width: number, height: number, spots: SpotsByMap): string {
  const sections = [...spots]
    .filter(([, list]) => list.length)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .flatMap(([map, list]) => [`[${map}]`, ...list.map(spotLine)])
  return ['; Written by Nostalgia Server.', `sprite ${sprite}`, `size ${width} ${height}`, ...sections, ''].join('\n')
}

/** The spots in one of the bundle's files, by map. A bundle without the file has none. */
export function bundleSpots(bundle: string, spots: string = advertSpots): SpotsByMap {
  const file = path.join(bundle, spots)
  return fs.existsSync(file) ? parseSpots(fs.readFileSync(file, 'utf8')) : new Map()
}

/** Removes every advertisement sprite the server has installed in its game folder. */
export function removeAdvertSprites(game: string): void {
  const folder = path.join(game, 'sprites')
  if (!fs.existsSync(folder)) return
  for (const file of fs.readdirSync(folder)) {
    if (spritePattern.test(file)) fs.rmSync(path.join(folder, file), { force: true })
  }
}

export type AdvertInstall = {
  /** The server's own game folder, as `cstrike` in its engine folder, with AMX Mod X in its `addons`. */
  game: string
  bundle: string
  /** The bundle's file with the spots of the game's maps. */
  spots?: string
  /** The server's maps; with none, every map the bundle has spots for. */
  maps?: readonly string[]
  /** The placement editor is on: the spots are its saved ones, first filled in from the bundle's for the maps they lack. */
  editor?: boolean
  /** The host's own sprite, where they uploaded one, in place of the placeholder. */
  picture?: Uint8Array
}

/**
 * Installs the advertisement's sprite as `sprites/nostalgia_ad_<hash>.spr` and writes the plugin's file. Sprites of an
 * earlier picture are removed, so the files a player downloads are the ones in use.
 */
export function installAdvert({ game, bundle, spots, maps = [], editor = false, picture }: AdvertInstall): void {
  const addons = path.join(game, 'addons')
  removeAdvertSprites(game)
  const bytes = picture ?? fs.readFileSync(path.join(bundle, advertSprite))
  const { width, height } = readSprite(bytes)
  const name = spriteName(bytes)
  fs.mkdirSync(path.join(game, 'sprites'), { recursive: true })
  fs.writeFileSync(path.join(game, 'sprites', name), bytes)
  const bundled = bundleSpots(bundle, spots)
  const all = editor ? seedSavedSpots(addons, bundled) : bundled
  fs.writeFileSync(
    path.join(addons, 'amxmodx/configs', advertConfig),
    advertConfigText('sprites/' + name, width, height, maps.length ? spotsFor(all, maps) : all)
  )
}
