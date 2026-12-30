// Builds Nostalgia's own advertisement, which shows until a host uploads a picture: a poster with the rainbow arch, the
// name and the website's address, over the seventies stripes (design/browser-sites.html).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WEBSITE_HOST } from '../../../packages/protocol/src/website.ts'
import { quantize } from '../src/shared/quantize.ts'
import { spriteTypes, writeSprite } from '../src/shared/sprite.ts'
import { type Color, createCanvas, drawArch, drawText, fillRect } from './pixel-font.ts'

const ROOT = path.dirname(fileURLToPath(import.meta.url))

/** The placeholder's size. 256x128 is what every engine takes; 512x256 is the same picture at twice the pixels. */
export type PlaceholderSize = 256 | 512

const palette = {
  ground: [36, 26, 46],
  red: [238, 69, 64],
  orange: [255, 138, 52],
  yellow: [255, 208, 70],
  cream: [255, 240, 207]
} as const satisfies Record<string, Color>

export const TAGLINE = 'HOST AND PLAY FREE'

/** The website's address on three lines, each wide enough to read across a map: broken after a hyphen and before the dot. */
export function addressLines(host: string = WEBSITE_HOST): string[] {
  const dot = host.lastIndexOf('.')
  const [first = '', ...rest] = host.slice(0, dot).split('-')
  return [...(rest.length > 0 ? [`${first}-`, rest.join('-')] : [first]), host.slice(dot)].map(line => line.toUpperCase())
}

export function drawPlaceholder(size: PlaceholderSize = 256) {
  const s = size / 256
  const canvas = createCanvas(size, size / 2, palette.ground)
  drawArch(canvas, 6 * s, 14 * s, 80 * s)
  drawText(canvas, 'NOSTALGIA', 92 * s, 10 * s, 3 * s, palette.cream)
  drawText(canvas, TAGLINE, 92 * s, 37 * s, s, palette.yellow)
  addressLines().forEach((line, row) => drawText(canvas, line, 92 * s, (51 + row * 17) * s, 2 * s, palette.cream))
  const stripes = [palette.red, palette.orange, palette.yellow]
  stripes.forEach((color, row) => fillRect(canvas, 0, (104 + row * 8) * s, size, 8 * s, color))
  return canvas
}

export function createAdvertPlaceholder(size: PlaceholderSize = 256): Uint8Array {
  const picture = drawPlaceholder(size)
  const { palette: colors, indices } = quantize(picture)
  return writeSprite({
    width: picture.width,
    height: picture.height,
    frames: [indices],
    palette: colors,
    type: spriteTypes.oriented,
    format: 'normal'
  })
}

export const placeholderFile = path.join(ROOT, 'sprites', 'nostalgia_advert.spr')

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(path.dirname(placeholderFile), { recursive: true })
  fs.writeFileSync(placeholderFile, createAdvertPlaceholder())
  console.log(`Wrote ${placeholderFile}`)
}
