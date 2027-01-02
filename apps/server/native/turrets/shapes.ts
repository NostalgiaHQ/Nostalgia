// The pieces Tower Defence's turrets are put together from: boxes, round bars and cut stones, in the game's units. A turret
// looks along x, with y to its left and z up. Every side shows a whole picture of its paint, so that its worn edges are
// the piece's own.
import type { Corner, Point, Triangle } from '../flag/mdl.ts'
import { SIZE } from './paint.ts'

type Range = readonly [from: number, to: number]
export type Axis = 'x' | 'y' | 'z'

const FAR = SIZE - 1
const corner = (at: Point, s: number, t: number): Corner => ({ at, bone: 0, s: s * FAR, t: t * FAR })
/** Counter-clockwise from outside, from the picture's bottom left. */
const side = (a: Point, b: Point, c: Point, d: Point): Triangle[] => {
  const [p, q, r, u] = [corner(a, 0, 1), corner(b, 1, 1), corner(c, 1, 0), corner(d, 0, 0)]
  return [
    [p, q, r],
    [p, r, u]
  ]
}

/** A box; with `taper`, its front is this much narrower and lower than its back, from 0 to 1. */
export function box([x0, x1]: Range, [y0, y1]: Range, [z0, z1]: Range, taper = 0): Triangle[] {
  const [my, mz] = [(y0 + y1) / 2, (z0 + z1) / 2]
  const front = (y: number, z: number): Point => [x1, y + (my - y) * taper, z + (mz - z) * taper]
  const [a, b, c, d]: Point[] = [front(y0, z0), front(y1, z0), front(y1, z1), front(y0, z1)]
  const [e, f, g, h]: Point[] = [
    [x0, y0, z0],
    [x0, y1, z0],
    [x0, y1, z1],
    [x0, y0, z1]
  ]
  return [
    ...side(a!, b!, c!, d!),
    ...side(f!, e!, h!, g!),
    ...side(b!, f!, g!, c!),
    ...side(e!, a!, d!, h!),
    ...side(h!, d!, c!, g!),
    ...side(f!, b!, a!, e!)
  ]
}

const turned: Record<Axis, (along: number, a: number, b: number) => Point> = {
  x: (along, a, b) => [along, a, b],
  y: (along, a, b) => [b, along, a],
  z: (along, a, b) => [a, b, along]
}

/**
 * A round bar along an axis, around (`a`, `b`): y and z for one along x, z and x for y, x and y for z. Each stop is how far
 * along it is and how wide there; a width of 0 is a point.
 */
export function bar(axis: Axis, [a, b]: readonly [number, number], stops: readonly Range[], sides = 8): Triangle[] {
  const at = (along: number, wide: number, i: number): Point => {
    const angle = ((i + 0.5) / sides) * Math.PI * 2
    return turned[axis](along, a + Math.cos(angle) * wide, b + Math.sin(angle) * wide)
  }
  const out: Triangle[] = []
  for (let n = 0; n + 1 < stops.length; n++) {
    const [[from, low], [to, high]] = [stops[n]!, stops[n + 1]!]
    for (let i = 0; i < sides; i++) {
      const [p, q, r, u] = [
        corner(at(from, low, i), i / sides, 1),
        corner(at(from, low, i + 1), (i + 1) / sides, 1),
        corner(at(to, high, i + 1), (i + 1) / sides, 0),
        corner(at(to, high, i), i / sides, 0)
      ]
      if (low > 0) out.push([p, q, high > 0 ? r : u])
      if (high > 0) out.push([p, r, u])
    }
  }
  const cap = ([along, wide]: Range, outwards: boolean) => {
    if (!wide) return
    for (let i = 0; i < sides; i++) {
      const round = (k: number): Corner => {
        const angle = ((k + 0.5) / sides) * Math.PI * 2
        return corner(at(along, wide, k), 0.5 + Math.cos(angle) * 0.45, 0.5 + Math.sin(angle) * 0.45)
      }
      const middle = corner(turned[axis](along, a, b), 0.5, 0.5)
      out.push(outwards ? [middle, round(i), round(i + 1)] : [middle, round(i + 1), round(i)])
    }
  }
  cap(stops[0]!, false)
  cap(stops.at(-1)!, true)
  return out
}

/** A ring around an axis, of short straight pieces: `wide` from its middle, `thick` to each side. */
export function ring(
  axis: Axis,
  along: number,
  [a, b]: readonly [number, number],
  wide: number,
  thick: number,
  sides = 10
): Triangle[] {
  const out: Triangle[] = []
  const at = (i: number, out: number, up: number): Point => {
    const angle = (i / sides) * Math.PI * 2
    return turned[axis](along + up, a + Math.cos(angle) * (wide + out), b + Math.sin(angle) * (wide + out))
  }
  for (let i = 0; i < sides; i++) {
    const loop = (k: number): Point[] => [at(k, thick, -thick), at(k, thick, thick), at(k, -thick, thick), at(k, -thick, -thick)]
    const [from, to] = [loop(i), loop(i + 1)]
    for (let k = 0; k < 4; k++) out.push(...side(from[k]!, to[k]!, to[(k + 1) % 4]!, from[(k + 1) % 4]!))
  }
  return out
}

/** A cut stone that stands up from a place: wide at its waist, a point at its top, and leaning if told so. */
export const stone = (x: number, y: number, [low, high]: Range, wide: number, lean: readonly [number, number] = [0, 0]): Triangle[] => {
  const waist = low + (high - low) * 0.35
  return bar('z', [x, y], [[low, wide * 0.5], [waist, wide], [high, 0]], 5).map(
    triangle =>
      triangle.map(c => {
        const up = (c.at[2] - low) / (high - low)
        return { ...c, at: [c.at[0] + lean[0] * up, c.at[1] + lean[1] * up, c.at[2]] as const }
      }) as unknown as Triangle
  )
}
