// Nostalgia's own advertisement, which shows until a host uploads a picture: a dark enamel sign with worn paint, quiet
// enough to belong on any map's walls (design/advert-banner.html, option F). `paintPoster` runs in a browser, for its
// fonts and canvas; build-advert-placeholder.ts opens one.
import { WEBSITE_HOST } from '../../../packages/protocol/src/website.ts'
import { BALL, SHAFT, STRIPES, STRIPE_WIDTH } from '../../../packages/theme/src/mark.ts'

export const POSTER = { width: 512, height: 256 } as const

export const NAME = 'NOSTALGIA'
export const TAGLINE = 'HOST AND PLAY FREE'

/** The website's address on three lines, each wide enough to read across a map: broken after a hyphen and before the dot. */
export function addressLines(host: string = WEBSITE_HOST): string[] {
  const dot = host.lastIndexOf('.')
  const [first = '', ...rest] = host.slice(0, dot).split('-')
  return [...(rest.length > 0 ? [`${first}-`, rest.join('-')] : [first]), host.slice(dot)]
}

/** Every word on the sign, from the top. The build keeps it beside the sprite, so a test sees when the sprite is old. */
export const posterText = (): string[] => [NAME, TAGLINE, ...addressLines()]

/** Paint faded by the sun: the mark's colours, and the letters', without their brightness. */
const INKS = {
  plate: '#2f3133',
  frame: '#8f8b80',
  stripes: ['#8d5a52', '#a5805f', '#b9a678'],
  ball: '#6f8583',
  shaft: '#a59f8f',
  name: '#c9c3b2',
  tagline: '#a59f8f',
  address: '#b9b3a3'
} as const

/** What `paintPoster` needs: it is sent to a page, so it can't reach anything outside its argument. */
export const posterInput = () => ({
  ...POSTER,
  name: NAME,
  tagline: TAGLINE,
  address: addressLines(),
  inks: INKS,
  mark: { stripes: STRIPES.map(({ d }) => d), stripeWidth: STRIPE_WIDTH, ball: BALL, shaft: SHAFT }
})
export type PosterInput = ReturnType<typeof posterInput>

/** Draws the sign, with the fonts `stencil` and `label` the page has loaded. Gives its RGBA bytes; alpha is 0 or 255. */
export function paintPoster({ width, height, name, tagline, address, inks, mark }: PosterInput): number[] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!

  // The plate and its painted frame.
  const plate = (inset: number, radius: number) => {
    context.beginPath()
    context.roundRect(inset, inset, width - inset * 2, height - inset * 2, radius)
  }
  context.fillStyle = inks.plate
  plate(0, 14)
  context.fill()
  context.strokeStyle = inks.frame
  context.lineWidth = 5
  plate(9, 9)
  context.stroke()

  // Nostalgia's mark, whose box is 128 wide.
  context.save()
  context.translate(17, 47)
  context.scale(1.25, 1.25)
  context.lineWidth = mark.stripeWidth
  mark.stripes.forEach((d, stripe) => {
    context.strokeStyle = inks.stripes[stripe]!
    context.stroke(new Path2D(d))
  })
  context.fillStyle = inks.shaft
  context.fillRect(mark.ball.cx - mark.shaft.width / 2, mark.ball.cy, mark.shaft.width, 118 - mark.ball.cy)
  context.fillStyle = inks.ball
  context.beginPath()
  context.arc(mark.ball.cx, mark.ball.cy, mark.ball.r, 0, Math.PI * 2)
  context.fill()
  context.restore()

  /** A line of text from `x`, stretched to `wide` pixels, or by `stretch` without it. */
  const line = (
    text: string,
    font: string,
    [x, y]: [number, number],
    ink: string,
    { wide, stretch = 1, after }: { wide?: number; stretch?: number; after?: () => void }
  ) => {
    context.save()
    context.font = font
    context.fillStyle = ink
    context.translate(x, y)
    context.scale(wide ? wide / context.measureText(text).width : stretch, 1)
    context.fillText(text, 0, 0)
    after?.()
    context.restore()
  }
  // The stencil's gap between an L's stem and its foot makes it an I and a full stop from afar: this closes it.
  const closeLs = () => {
    for (let at = name.indexOf('L'); at >= 0; at = name.indexOf('L', at + 1)) {
      const [left, wide] = [name.slice(0, at), 'L'].map(text => context.measureText(text).width) as [number, number]
      context.fillRect(left + wide * 0.3, -11.5, wide * 0.45, 11.5)
    }
  }
  line(name, '84px stencil', [184, 96], inks.name, { wide: 304, after: closeLs })
  line(tagline, '22px label', [186, 124], inks.tagline, { wide: 300 })
  address.forEach((text, row) => line(text, '31px label', [186, 157 + row * 29], inks.address, { stretch: 1.22 }))

  // Wear: smooth noise in four sizes, the same every time, takes the paint off in places and mottles the rest.
  const hash = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  const smooth = (x: number, y: number, seed: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [x - i, y - j].map(t => t * t * (3 - 2 * t)) as [number, number]
    const row = (k: number) => hash(i, k, seed) * (1 - u) + hash(i + 1, k, seed) * u
    return row(j) * (1 - v) + row(j + 1) * v
  }
  const SEED = 21
  const picture = context.getImageData(0, 0, width, height)
  const pixels = picture.data
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      const wear =
        smooth(x / 60, y / 60, SEED) * 0.45 +
        smooth(x / 20, y / 20, SEED + 1) * 0.3 +
        smooth(x / 7, y / 7, SEED + 2) * 0.15 +
        smooth(x / 2.5, y / 2.5, SEED + 3) * 0.1
      const edge = Math.min(x, width - 1 - x, y, height - 1 - y)
      const chip = 10.4 * smooth(x / 14, y / 14, SEED + 9) * smooth(x / 45, y / 45, SEED + 7) + 0.4
      const gone = pixels[at + 3]! < 128 || wear < 0.2 || edge < chip
      const tone = 1 + (wear - 0.5) * 0.3 + (hash(x, y, 5) - 0.5) * 0.12
      for (let channel = 0; channel < 3; channel++) pixels[at + channel] = Math.round(pixels[at + channel]! * tone)
      pixels[at + 3] = gone ? 0 : 255
    }
  }
  return [...pixels]
}
