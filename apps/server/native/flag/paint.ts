// The standard's textures: worn cloth in the team's colour with our logo on a pale patch, and plain steel. Each team's
// patch has a shape of its own, round or pointed, for players who can't tell the two colours apart.
import type { Texture } from './mdl.ts'

export type Team = 'blue' | 'red'
type Rgb = readonly [number, number, number]

export const CLOTH = { width: 128, height: 256 } as const
export const PLAIN = 32

const TEAM: Record<Team, Rgb> = { blue: [44, 118, 238], red: [186, 34, 28] }
const PALE: Rgb = [236, 231, 214]
const STEEL: Rgb = [126, 130, 134]
/** apps/site/public/favicon.svg: three arches, and a teal stem with its eye. */
const ARCHES: readonly { radius: number; colour: Rgb }[] = [
  { radius: 51, colour: [238, 69, 64] },
  { radius: 38, colour: [255, 138, 52] },
  { radius: 25, colour: [255, 208, 70] }
]
const TEAL: Rgb = [34, 184, 167]
const GLINT: Rgb = [255, 240, 207]

const times = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]
function grain(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** The logo's colour at a point of its own 128 by 128 square, y down. Null outside its lines. */
export function logo(x: number, y: number): Rgb | null {
  if (Math.hypot(x - 60, y - 71) < 3.4) return GLINT
  if (Math.hypot(x - 64, y - 75) < 12.5) return TEAL
  if (Math.abs(x - 64) < 3.5 && y > 80 && y < 118) return TEAL
  if (y > 118) return null
  const from = y < 60 ? Math.hypot(x - 64, y - 60) : Math.abs(x - 64)
  return ARCHES.find(({ radius }) => Math.abs(from - radius) < 6.7)?.colour ?? null
}

/** Where the logo's middle is on the cloth, and how many texels a side it takes. */
const LOGO = { x: 64, y: 78, size: 62 }

/** Whether the pale patch under the logo is at a point, in texels from its middle: round for blue, a diamond for red. */
export const onPatch = (team: Team, x: number, y: number): boolean =>
  team === 'blue' ? Math.hypot(x, y) < 47 : Math.abs(x) + Math.abs(y) < 60 && Math.abs(x) < 50

function clothAt(team: Team, x: number, y: number): Rgb {
  const [dx, dy] = [x - LOGO.x, y - LOGO.y]
  const scale = 128 / LOGO.size
  const drawn = logo(64 + dx * scale, 64 + dy * scale)
  if (drawn) return drawn
  if (onPatch(team, dx, dy)) return PALE
  // Hems down both sides, and two chevrons that follow the cut at the bottom.
  if (x < 7 || x > CLOTH.width - 7) return times(TEAM[team], 0.6)
  const below = y + Math.abs(x - 64) * -0.42
  if ((below > 148 && below < 156) || (below > 162 && below < 166)) return PALE
  return TEAM[team]
}

/** Each texel is the mean of four points in it, so that the logo's curves are smooth. */
export function cloth(team: Team): Texture {
  const { width, height } = CLOTH
  const rgb = new Uint8Array(width * height * 3)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const worn = 0.86 + grain(x, y) * 0.08 + 0.06 * Math.sin(x * 0.21 + y * 0.035)
      const points = [0.25, 0.75].flatMap(v => [0.25, 0.75].map(u => clothAt(team, x + u, y + v)))
      for (let c = 0; c < 3; c++)
        rgb[(y * width + x) * 3 + c] = Math.round((points.reduce((sum, p) => sum + p[c]!, 0) / 4) * worn)
    }
  return { name: `cloth_${team}.bmp`, width, height, rgb }
}

/** One colour with a little wear, for the steel and the painted ends. */
export function plain(name: string, colour: Rgb): Texture {
  const rgb = new Uint8Array(PLAIN * PLAIN * 3)
  for (let i = 0; i < PLAIN * PLAIN; i++)
    rgb.set(times(colour, 0.78 + grain(i % PLAIN, Math.floor(i / PLAIN)) * 0.2).map(Math.round), i * 3)
  return { name: `${name}.bmp`, width: PLAIN, height: PLAIN, rgb }
}

export const steel = (): Texture => plain('steel', STEEL)
export const ends = (team: Team): Texture => plain(`ends_${team}`, TEAM[team])
