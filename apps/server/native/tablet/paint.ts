// The tablet's pictures: a worn dark case with rubber corners, as builders carry, and the screen behind what the page
// draws on it: a faint plan in glass that is switched on.
import type { Texture } from '../flag/mdl.ts'

type Rgb = readonly [number, number, number]
export const BODY = { width: 128, height: 88 } as const
export const GLASS = { width: 128, height: 88 } as const

const CASE: Rgb = [50, 54, 62]
const RUBBER: Rgb = [26, 27, 31]
const STRIPE: Rgb = [214, 150, 48]
const LIGHT: Rgb = [92, 240, 184]
const SCREW: Rgb = [128, 134, 142]

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
function grain(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

function picture(name: string, { width, height }: { width: number; height: number }, at: (x: number, y: number) => Rgb): Texture {
  const rgb = new Uint8Array(width * height * 3)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) rgb.set(at(x, y).map(value => Math.round(Math.min(255, Math.max(0, value)))), (y * width + x) * 3)
  return { name, width, height, rgb }
}

function caseAt(x: number, y: number): Rgb {
  const { width, height } = BODY
  const [fromSide, fromEnd] = [Math.min(x, width - 1 - x), Math.min(y, height - 1 - y)]
  // The rim catches the light, and wear makes it paler here and there.
  const edge = Math.min(fromSide, fromEnd)
  const worn = grain(x >> 2, y >> 2) * 0.5 + grain(x, y) * 0.5
  if (fromSide + fromEnd < 24) {
    if (Math.hypot(fromSide - 8, fromEnd - 8) < 2.1) return SCREW
    if (fromSide + fromEnd > 21.5) return [12, 12, 14]
    return mix(RUBBER, [70, 72, 78], edge < 2 ? 0.7 : worn * 0.25)
  }
  // A button, a light and a stripe under the screen.
  if (fromEnd < 7 && y > height / 2) {
    if (Math.abs(x - 64) < 7 && fromEnd > 1.5 && fromEnd < 5.5) return Math.abs(x - 64) < 6 && fromEnd > 2 && fromEnd < 5 ? [34, 36, 42] : [88, 94, 104]
    if (Math.hypot(x - 80, fromEnd - 3.5) < 1.6) return LIGHT
    if (x > 28 && x < 46 && fromEnd > 2 && fromEnd < 5) return (x + y) % 8 < 4 ? STRIPE : [22, 22, 24]
  }
  return mix(CASE, edge < 2 ? [138, 146, 158] : [30, 32, 38], edge < 2 ? 0.55 : worn * 0.35)
}

export const body = (): Texture => picture('nostalgia_tab.bmp', BODY, caseAt)

function glassAt(x: number, y: number): Rgb {
  const { width, height } = GLASS
  const glow = 1 - Math.hypot((x / width - 0.5) * 1.3, (y / height - 0.5) * 1.3)
  const line = x % 8 === 4 || y % 8 === 4
  return mix([8, 22, 26], [44, 128, 112], glow * (line ? 0.75 : 0.32))
}

export const glass = (): Texture => picture('nostalgia_glass.bmp', GLASS, glassAt)
