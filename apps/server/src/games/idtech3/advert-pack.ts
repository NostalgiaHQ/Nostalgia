// The pack with Nostalgia's signs on the walls of an id Tech 3 game's maps. The engine's game code (cg_signs.c in our fork
// for Quake III Arena, web/signs.c in the one for Enemy Territory) draws them: it reads signs/<map>.txt for where they
// hang, and the shader nostalgia/sign for their picture. The map's own files stay as they are, and a player whose game has
// other code sees no signs.
import fs from 'node:fs'
import path from 'node:path'
import { advertSprite, bundleSpots } from '../../main/advert.ts'
import { describeSprite, fromBase64 } from '../../shared/advert-picture.ts'
import { type Spot, spotLine, type SpotsByMap } from '../../shared/advert-spots.ts'
import { pk3, type Pk3Entry } from './pk3.ts'
import { tga } from './tga.ts'

export const SIGNS_PACK = 'zz-nostalgia-signs.pk3'

/** The most signs the game code hangs on a map. */
export const MAX_SIGNS = 8

const PICTURE = 'gfx/nostalgia/sign.tga'

/** The sign takes its brightness from its spot (rgbGen vertex), and never shimmers against its wall (polygonOffset). */
const shader = (transparent: boolean): string =>
  [
    'nostalgia/sign',
    '{',
    '\tcull none',
    '\tpolygonOffset',
    '\tnopicmip',
    '\t{',
    `\t\tclampmap ${PICTURE}`,
    ...(transparent ? ['\t\talphaFunc GE128'] : []),
    '\t\trgbGen vertex',
    '\t}',
    '}',
    ''
  ].join('\n')

/** A map's file: each spot's nine numbers on a line. One that doesn't say how bright it is hangs at full brightness. */
export const signsText = (spots: readonly Spot[]): string =>
  spots
    .slice(0, MAX_SIGNS)
    .map(spot => spotLine({ ...spot, light: spot.light ?? 255 }) + '\n')
    .join('')

/** The pack, with the picture of `sprite` at the spots. */
export function signsPack(sprite: Uint8Array, spots: SpotsByMap): Buffer {
  const { width, height, transparent, pixels } = describeSprite(sprite)
  const text = (name: string, data: string): Pk3Entry => ({ name, data: Buffer.from(data, 'latin1') })
  return pk3([
    { name: PICTURE, data: tga(width, height, fromBase64(pixels)) },
    text('scripts/nostalgia_signs.shader', shader(transparent)),
    ...[...spots].filter(([, list]) => list.length).map(([map, list]) => text(`signs/${map}.txt`, signsText(list)))
  ])
}

/**
 * Writes the pack into `folder`, a game's own folder that the server reads, with the picture and the spots of `bundle`
 * (what the app ships beside the engine; `spotsFile` is the game's own list there). A pack that already holds the same is left as it is, so players keep their
 * copy. Without a bundle, or one without the spots, there are no signs.
 */
export function packSigns(folder: string, bundle: string | null, spotsFile: string): void {
  const file = path.join(folder, SIGNS_PACK)
  const spots = bundle ? bundleSpots(bundle, spotsFile) : undefined
  if (!bundle || !spots?.size) return fs.rmSync(file, { force: true })
  const pack = signsPack(fs.readFileSync(path.join(bundle, advertSprite)), spots)
  const current = fs.existsSync(file) ? fs.readFileSync(file) : undefined
  if (current?.equals(pack)) return
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(file, pack)
}
