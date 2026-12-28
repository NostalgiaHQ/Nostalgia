// The flag of Capture the Flag on Half-Life servers: a standard, a long cloth hung from a crossbar on a pole
// (design/half-life-ctf.html, F2). In the game's units, z up, facing along x; a player is 72 high.
import type { Bone, Corner, Mesh, Model, Point, Pose, Sequence, Texture, Triangle } from './mdl.ts'
import { CLOTH, PLAIN, cloth, ends, steel } from './paint.ts'

/** The model's sequences, by their place in the file. The plugin plays them by number. */
export const SEQUENCES = ['stands', 'carried', 'dropped'] as const
/** `pev->body` for a flag with its foot, and for one on a carrier's back. */
export const BODIES = { foot: 0, noFoot: 1 } as const
/** `pev->skin`. */
export const SKINS = { blue: 0, red: 1 } as const

const POLE = 90
const BAR = 86
const CLOTH_LEFT = -13
const CLOTH_RIGHT = 13
const CLOTH_END = 32
/** How much higher the cloth's end is in the middle than at its two points. */
const CUT = 9
const COLUMNS = 4
const ROWS = 6
/** The cloth hangs before the pole, far enough to swing without reaching it. */
const AHEAD = 3.2
const FALL = (BAR - CLOTH_END) / ROWS

const TEXTURE = { steel: 0, ends: 1, cloth: 2, redEnds: 3, redCloth: 4 } as const

const corner = (x: number, y: number, z: number, s: number, t: number, bone = 0): Corner => ({ at: [x, y, z], bone, s, t })
const quad = (a: Corner, b: Corner, c: Corner, d: Corner): Triangle[] => [
  [a, b, c],
  [a, c, d]
]
const texel = (at: number) => Math.min(PLAIN - 1, Math.max(0, at * PLAIN))

/** An upright tube or cone round (x, y), with its ends closed. A radius of zero is a point. */
function tube(from: readonly [z: number, r: number], to: readonly [z: number, r: number], sides: number): Triangle[] {
  const at = ([z, r]: readonly [number, number], i: number, v: number) => {
    const angle = (i / sides) * Math.PI * 2
    return corner(Math.cos(angle) * r, Math.sin(angle) * r, z, texel(i / sides), texel(v))
  }
  const out: Triangle[] = []
  for (let i = 0; i < sides; i++) {
    const [a, b, c, d] = [at(from, i, 1), at(from, i + 1, 1), at(to, i + 1, 0), at(to, i, 0)]
    if (from[1] > 0) out.push([a, b, to[1] > 0 ? c : d])
    if (to[1] > 0) out.push([a, c, d])
    if (from[1] > 0) out.push([corner(0, 0, from[0], 16, 16), b, a])
    if (to[1] > 0) out.push([corner(0, 0, to[0], 16, 16), d, c])
  }
  return out
}

function box([x0, y0, z0]: Point, [x1, y1, z1]: Point): Triangle[] {
  const far = PLAIN - 1
  const side = (a: Point, b: Point, c: Point, d: Point) =>
    quad(corner(...a, 0, far), corner(...b, far, far), corner(...c, far, 0), corner(...d, 0, 0))
  return [
    ...side([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]),
    ...side([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]),
    ...side([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]),
    ...side([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]),
    ...side([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]),
    ...side([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0])
  ]
}

/** The cloth, seen from both sides. Its first row is fixed to the bar; each one under it moves with a bone of its own. */
function hanging(): Triangle[] {
  const at = (column: number, row: number): Corner => {
    const u = column / COLUMNS
    const end = CLOTH_END + CUT * (1 - Math.abs(u * 2 - 1))
    const z = BAR - ((BAR - end) * row) / ROWS
    const down = (BAR - z) / (BAR - CLOTH_END)
    const y = CLOTH_LEFT + (CLOTH_RIGHT - CLOTH_LEFT) * u
    return corner(AHEAD, y, z, u * (CLOTH.width - 1), down * (CLOTH.height - 1), row)
  }
  const front: Triangle[] = []
  for (let column = 0; column < COLUMNS; column++)
    for (let row = 0; row < ROWS; row++)
      front.push(...quad(at(column, row + 1), at(column + 1, row + 1), at(column + 1, row), at(column, row)))
  // The back's texels are mirrored, so that the logo reads the same from behind.
  const mirrored = (c: Corner): Corner => ({ ...c, at: [c.at[0] - 0.1, c.at[1], c.at[2]], s: CLOTH.width - 1 - c.s })
  return [...front, ...front.map(([a, b, c]): Triangle => [mirrored(a), mirrored(c), mirrored(b)])]
}

const bones: Bone[] = [
  { name: 'pole', parent: -1, at: [0, 0, 0] },
  ...Array.from({ length: ROWS }, (_, i) => ({
    name: `cloth${i + 1}`,
    parent: i,
    at: [AHEAD, 0, BAR - FALL * i] as const
  }))
]

const FRAMES = 41
/** The cloth swings by `size` radians a row, a little later the lower it is, and comes round as the sequence does. */
const swing = (size: number, times = 1, lean = 0) => (bone: number, frame: number): Pose => ({
  turn: [0, lean + size * Math.sin((frame / (FRAMES - 1)) * Math.PI * 2 * times - bone * 0.8), 0]
})

function sequence(name: (typeof SEQUENCES)[number], pole: Pose, move: (bone: number, frame: number) => Pose): Sequence {
  return { name, fps: 12, frames: FRAMES, pose: (bone, frame) => (bone === 0 ? pole : move(bone, frame)) }
}

const sequences: Sequence[] = [
  sequence('stands', {}, swing(0.035, 1, -0.008)),
  // A player's place is 36 over the floor. The pole goes up from behind the hips, with the cloth blown back.
  // It is turned round, for the cloth to hang behind the pole and not over the carrier's head.
  sequence('carried', { move: [-10, 0, -22], turn: [0, 0.1, Math.PI] }, swing(0.05, 3, -0.04)),
  // Where a carrier fell: planted askew.
  sequence('dropped', { move: [0, 0, -2], turn: [0.2, 0.12, 0] }, swing(0.03, 1, -0.01))
]

const mesh = (texture: number, ...triangles: Triangle[][]): Mesh => ({ texture, triangles: triangles.flat() })

export function standard(): Model {
  const textures: Texture[] = []
  textures[TEXTURE.steel] = steel()
  textures[TEXTURE.ends] = ends('blue')
  textures[TEXTURE.cloth] = cloth('blue')
  textures[TEXTURE.redEnds] = ends('red')
  textures[TEXTURE.redCloth] = cloth('red')
  const { steel: s, ends: e, cloth: c, redEnds, redCloth } = TEXTURE
  return {
    name: 'flag.mdl',
    bones,
    parts: [
      {
        name: 'standard',
        variants: [
          [
            mesh(s, tube([3, 1.1], [POLE, 1.1], 6), box([0.8, -14, BAR - 0.8], [AHEAD - 0.1, 14, BAR + 0.8])),
            mesh(
              e,
              tube([POLE, 1.4], [POLE + 2.5, 2.6], 6),
              tube([POLE + 2.5, 2.6], [POLE + 8, 0], 6),
              box([0.5, -16, BAR - 1.4], [3.3, -14, BAR + 1.4]),
              box([0.5, 14, BAR - 1.4], [3.3, 16, BAR + 1.4])
            ),
            mesh(c, hanging())
          ]
        ]
      },
      { name: 'foot', variants: [[mesh(s, tube([0, 9], [3, 7.5], 10), tube([3, 3], [7, 2.2], 8))], []] }
    ],
    textures,
    skins: [
      [s, e, c, redEnds, redCloth],
      [s, redEnds, redCloth, redEnds, redCloth]
    ],
    sequences,
    bounds: [
      [-40, -24, -36],
      [40, 24, 104]
    ]
  }
}
