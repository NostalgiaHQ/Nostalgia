// What Tower Defence's turrets are painted with: metals with worn edges and rivets, and lights that shine by themselves.
import type { Texture } from '../flag/mdl.ts'

export const SIZE = 32
type Rgb = readonly [number, number, number]

const METALS = {
  steel: [134, 140, 148],
  dark: [62, 66, 74],
  olive: [104, 112, 78],
  copper: [196, 116, 66],
  brass: [198, 158, 78],
  gold: [246, 196, 70],
  red: [184, 52, 42],
  ice: [150, 206, 238],
  white: [214, 220, 226],
  wood: [150, 108, 66],
  orange: [236, 112, 44]
} as const satisfies Record<string, Rgb>
/** Lit whatever the light around them (the engine's fullbright flag). */
const LIGHTS = {
  on: [120, 255, 150],
  amber: [255, 190, 70],
  hot: [255, 120, 40],
  cold: [110, 205, 255],
  violet: [190, 120, 255],
  green: [110, 255, 170],
  off: [40, 46, 52]
} as const satisfies Record<string, Rgb>

export type Paint = keyof typeof METALS | keyof typeof LIGHTS
export const PAINTS = [...Object.keys(METALS), ...Object.keys(LIGHTS)] as Paint[]
const FULLBRIGHT = 4

const grain = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** How bright a metal is at a texel: its edges are worn to the bare metal, with a groove inside them and a rivet in each corner. */
function worn(x: number, y: number): number {
  const edge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y)
  const rivet = Math.hypot(Math.min(x, SIZE - 1 - x) - 6, Math.min(y, SIZE - 1 - y) - 6)
  const base = 0.8 + grain(x, y) * 0.12 + 0.08 * (1 - y / SIZE)
  if (edge < 1) return 1.25
  if (edge < 2) return 1.05
  if (edge === 3) return base * 0.72
  if (rivet < 1.2) return 1.2
  return rivet < 2.3 ? base * 0.75 : base
}

export function painted(paint: Paint): Texture {
  const light = paint in LIGHTS
  const colour = light ? LIGHTS[paint as keyof typeof LIGHTS] : METALS[paint as keyof typeof METALS]
  const rgb = new Uint8Array(SIZE * SIZE * 3)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const middle = 1 - Math.hypot(x - SIZE / 2, y - SIZE / 2) / SIZE
      for (let c = 0; c < 3; c++) {
        // A light is whitest in its middle.
        const value = light ? colour[c]! + (255 - colour[c]!) * (paint === 'off' ? 0 : middle * 0.45) : colour[c]! * worn(x, y)
        rgb[(y * SIZE + x) * 3 + c] = Math.min(255, Math.round(value))
      }
    }
  return { name: `${paint}.bmp`, width: SIZE, height: SIZE, rgb, flags: light ? FULLBRIGHT : 0 }
}
