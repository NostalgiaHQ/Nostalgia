// The crate that comes down by parachute in Tower Defence. `pev->body` 0 is in the air, 1 stands on the ground without its
// parachute. It stands on its own origin; the parachute is well over a player's head.
import type { Mesh, Model, Point, Triangle } from '../flag/mdl.ts'
import { type Paint, painted, SIZE } from './paint.ts'
import { bar, box } from './shapes.ts'

export const CRATE = { air: 0, ground: 1 } as const
/** Half its width, and its height. */
const HALF = 17
const HIGH = 30

const PANELS = 12
/** The parachute from its rim to its top: how wide, and how high. */
const DOME: readonly (readonly [wide: number, high: number])[] = [[58, 104], [55, 120], [44, 134], [26, 143], [0, 147]]

const at = (ring: number, i: number): Point => {
  const [wide, high] = DOME[ring]!
  const angle = (i / PANELS) * Math.PI * 2
  return [Math.cos(angle) * wide, Math.sin(angle) * wide, high]
}
const corner = (point: Point, s: number, t: number) => ({ at: point, bone: 0, s: s * (SIZE - 1), t: t * (SIZE - 1) })

/** Every other panel, seen from outside and from under it. */
function panels(odd: 0 | 1): Triangle[] {
  const out: Triangle[] = []
  for (let i = odd; i < PANELS; i += 2)
    for (let ring = 0; ring + 1 < DOME.length; ring++) {
      const [a, b, c, d] = [
        corner(at(ring, i), 0.2, 0.8),
        corner(at(ring, i + 1), 0.8, 0.8),
        corner(at(ring + 1, i + 1), 0.8, 0.2),
        corner(at(ring + 1, i), 0.2, 0.2)
      ]
      const faces: Triangle[] = DOME[ring + 1]![0] ? [[a, b, c], [a, c, d]] : [[a, b, c]]
      for (const [p, q, r] of faces) out.push([p, q, r], [p, r, q])
    }
  return out
}

/** A cord is a blade seen from both sides. */
function cords(): Triangle[] {
  return Array.from({ length: PANELS }, (_, i): Triangle[] => {
    const top = at(0, i)
    const foot: Point = [Math.sign(top[0] || 1) * (HALF - 3), Math.sign(top[1] || 1) * (HALF - 3), HIGH]
    const [x, y] = [-Math.sin((i / PANELS) * Math.PI * 2) * 0.7, Math.cos((i / PANELS) * Math.PI * 2) * 0.7]
    const [a, b, c] = [corner(foot, 0.5, 0.8), corner([top[0] - x, top[1] - y, top[2]], 0.4, 0.2), corner([top[0] + x, top[1] + y, top[2]], 0.6, 0.2)]
    return [[a, b, c], [a, c, b]]
  }).flat()
}

export function crate(): Model {
  const [low, high] = [[-HALF, HALF] as const, [0, HIGH] as const]
  const rim = HALF + 1.2
  const box4 = (z: readonly [number, number]) => box([-rim, rim], [-rim, rim], z)
  const ground: readonly (readonly [Paint, Triangle[]])[] = [
    ['wood', box(low, low, high)],
    ['dark', [...box4([0, 4]), ...box4([HIGH - 4, HIGH + 0.6])]],
    // Straps over it, and a lamp on top that shines from far.
    ['orange', [...box([-4, 4], [-rim - 0.3, rim + 0.3], [-0.1, HIGH + 1]), ...box([-rim - 0.3, rim + 0.3], [-4, 4], [-0.1, HIGH + 1])]],
    ['steel', bar('z', [0, 0], [[HIGH, 5], [HIGH + 3, 4.4]], 8)],
    ['amber', bar('z', [0, 0], [[HIGH + 3, 3.6], [HIGH + 6, 3], [HIGH + 7.4, 1.4]], 8)]
  ]
  const air: typeof ground = [...ground, ['orange', panels(0)], ['white', panels(1)], ['dark', cords()]]
  const paints = [...new Set(air.map(([paint]) => paint))]
  const meshes = (pieces: typeof ground): Mesh[] =>
    paints.flatMap((paint, texture) => {
      const triangles = pieces.filter(([each]) => each === paint).flatMap(([, all]) => all)
      return triangles.length ? [{ texture, triangles }] : []
    })
  return {
    name: 'td_crate.mdl',
    packed: true,
    bones: [{ name: 'crate', parent: -1, at: [0, 0, 0] }],
    parts: [{ name: 'crate', variants: [meshes(air), meshes(ground)] }],
    textures: paints.map(painted),
    skins: [paints.map((_, i) => i)],
    sequences: [{ name: 'stands', fps: 1, frames: 1, pose: () => ({}) }],
    bounds: [
      [-60, -60, 0],
      [60, 60, 150]
    ]
  }
}
