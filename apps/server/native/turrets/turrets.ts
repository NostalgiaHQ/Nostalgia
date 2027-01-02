// Tower Defence's six turrets, each one model whose body has a shape and a set of lamps for every level (turretBody). A
// turret takes a new shape at levels 4, 7 and 10, and three lamps on its back and sides count the levels in between, so that
// any two levels can be told apart from where a player stands.
import { SHAPE_LEVELS, turretShape } from '../../../../packages/protocol/src/towerDefence/looks.ts'
import { UPGRADES } from '../../../../packages/protocol/src/towerDefence/rules.ts'
import type { Mesh, Model, Triangle } from '../flag/mdl.ts'
import { type Paint, painted } from './paint.ts'
import { bar, box, ring, stone } from './shapes.ts'

export const LEVELS = UPGRADES.levels
/** How many of the three lamps are lit: one at a shape's first level, then one more at each. The last level has them all. */
export const lampsOf = (level: number): number => (level === LEVELS ? 3 : ((level - 1) % 3) + 1)

type Piece = readonly [paint: Paint, triangles: Triangle[]]
type Shape = 0 | 1 | 2 | 3
type Look = {
  pieces: (shape: Shape) => Piece[]
  /** Where the lamps are: how far back, how far to each side, and how high. */
  lamps: (shape: Shape) => { back: number; side: number; high: number }
}

/** The metal a shape's trimmings are of. */
const TRIM: readonly Paint[] = ['steel', 'copper', 'brass', 'gold']

const both = (make: (side: 1 | -1) => Piece[]): Piece[] => [...make(1), ...make(-1)]
/** A range of y mirrored to the other side, still from low to high. */
const on = (side: 1 | -1, from: number, to: number): readonly [number, number] => (side > 0 ? [from, to] : [-to, -from])

/** What all but the coil turn on: a foot, a post and a fork that holds the gun. */
function mount(shape: Shape, high: number): Piece[] {
  const wide = 15 + shape * 2
  return [
    ['dark', bar('z', [0, 0], [[0, wide], [5, wide * 0.8]], 8)],
    [TRIM[shape]!, bar('z', [0, 0], [[5, wide * 0.62], [7, wide * 0.62]], 8)],
    ['steel', bar('z', [0, 0], [[7, 6], [high - 7, 5]], 8)]
  ]
}

/** One barrel, two, four, and two drums of six that could mow a street. */
const gun: Look = {
  lamps: shape => ({ back: [-14, -18, -20, -22][shape]!, side: [8, 11, 25.5, 15][shape]!, high: [39, 40.2, 38.5, 38][shape]! }),
  pieces(shape) {
    const barrel = (y: number, z: number, long: number, wide = 2.3): Piece[] => [
      ['dark', bar('x', [y, z], [[8, wide], [long, wide]], 6)],
      ['steel', bar('x', [y, z], [[long - 7, wide + 1.3], [long, wide + 1.3]], 6)]
    ]
    const base = mount(shape, 34)
    if (shape === 0)
      return [
        ...base,
        ['olive', box([-14, 10], [-7, 7], [27, 41])],
        ['dark', box([-8, 4], [7, 14], [24, 36])],
        ...barrel(0, 34, 38)
      ]
    if (shape === 1)
      return [
        ...base,
        ['olive', box([-18, 12], [-10, 10], [26, 43], 0.15)],
        ...both((s): Piece[] => [
          ['dark', box([-10, 4], on(s, 10, 18), [22, 37])],
          ...barrel(5 * s, 34, 46, 2.6)
        ]),
        ['copper', box([-12, 4], [-5, 5], [43, 46])]
      ]
    if (shape === 2)
      return [
        ...base,
        ['olive', box([-20, 14], [-13, 13], [24, 46], 0.12)],
        ...both((s): Piece[] => [
          ['dark', bar('x', [20 * s, 30], [[-12, 8], [4, 8]], 10)],
          ['brass', bar('x', [20 * s, 30], [[4, 5], [6, 5]], 10)],
          // A shield of two leaning plates.
          ['olive', box([14, 18], on(s, 9, 25), [20, 52])],
          ...barrel(5 * s, 39, 52, 2.5),
          ...barrel(5 * s, 30, 52, 2.5)
        ]),
        ['brass', box([-14, 6], [-7, 7], [46, 50])]
      ]
    const drum = (s: 1 | -1): Piece[] => [
      ['dark', bar('x', [12 * s, 35], [[10, 9], [20, 9]], 12)],
      ...Array.from({ length: 6 }, (_, i): Piece => {
        const angle = (i / 6) * Math.PI * 2
        return ['steel', bar('x', [12 * s + Math.cos(angle) * 5.4, 35 + Math.sin(angle) * 5.4], [[20, 1.8], [60, 1.8]], 5)]
      }),
      ['gold', ring('x', 38, [12 * s, 35], 7.6, 1.2, 12)],
      ['gold', ring('x', 57, [12 * s, 35], 7.6, 1.5, 12)],
      ['hot', bar('x', [12 * s, 35], [[20, 2.4], [56, 2.4]], 6)],
      ['dark', bar('x', [25 * s, 28], [[-16, 10], [4, 10]], 10)],
      ['gold', bar('x', [25 * s, 28], [[4, 6], [7, 6]], 10)]
    ]
    return [
      ...base,
      ['dark', box([-22, 12], [-14, 14], [22, 48], 0.1)],
      ['gold', box([-18, 8], [-8, 8], [48, 52])],
      ['gold', box([-20, -4], [-1.5, 1.5], [52, 64], 0.5)],
      ...both(drum)
    ]
  }
}

/** A short barrel, a long one with a brake, a pair, and one that could sink a ship. */
const cannon: Look = {
  lamps: shape => ({ back: [-16, -20, -22, -26][shape]!, side: [10, 17, 26, 26.5][shape]!, high: 37 }),
  pieces(shape) {
    const base = mount(shape, 32)
    const barrel = (y: number, wide: number, long: number, trim: Paint): Piece[] => [
      ['dark', bar('x', [y, 34], [[6, wide * 1.25], [long * 0.45, wide * 1.1], [long - 9, wide * 0.85]], 10)],
      [trim, bar('x', [y, 34], [[long - 10, wide * 1.3], [long, wide * 1.3]], 10)],
      [trim, ring('x', long * 0.42, [y, 34], wide * 1.15, 1.3, 10)]
    ]
    if (shape === 0) return [...base, ['steel', box([-16, 10], [-9, 9], [24, 43], 0.1)], ...barrel(0, 5.5, 36, 'steel')]
    if (shape === 1)
      return [
        ...base,
        ['steel', box([-20, 12], [-12, 12], [23, 45], 0.15)],
        ...barrel(0, 6.5, 54, 'copper'),
        ...both((s): Piece[] => [
          ['copper', bar('x', [9 * s, 44], [[-8, 2.6], [22, 2.6]], 6)],
          ['dark', box([-12, 6], on(s, 12, 16), [20, 40])]
        ])
      ]
    if (shape === 2)
      return [
        ...base,
        ['steel', box([-22, 14], [-20, 20], [22, 47], 0.1)],
        ...both((s): Piece[] => [...barrel(10 * s, 6.4, 58, 'brass'), ['dark', box([-14, 10], on(s, 20, 25), [18, 42], 0.1)]]),
        ['brass', box([-16, 8], [-4, 4], [47, 51])]
      ]
    return [
      ...base,
      ['dark', box([-26, 12], [-18, 18], [20, 52], 0.12)],
      ['dark', bar('x', [0, 35], [[8, 15], [30, 13.5], [66, 10.5]], 12)],
      ...[20, 34, 48].map((x): Piece => ['gold', ring('x', x, [0, 35], 14.5 - x * 0.05, 1.8, 12)]),
      ['gold', bar('x', [0, 35], [[64, 14.5], [76, 14.5]], 12)],
      ['hot', bar('x', [0, 35], [[76, 9.5], [76.6, 9.5]], 12)],
      ...both((s): Piece[] => [
        ['gold', bar('x', [13 * s, 50], [[-14, 3.4], [26, 3.4]], 8)],
        ['dark', box([-20, 16], on(s, 18, 25), [14, 46], 0.15)],
        ['hot', box([-12, 8], on(s, 25, 25.8), [27, 31])]
      ])
    ]
  }
}

/** A tank of cold and a nozzle with an ice stone in it: two tanks, a crown of stones, and at last one great stone. */
const frost: Look = {
  lamps: shape => ({ back: [-25, -25, -25, -25][shape]!, side: [9, 9, 9, 13][shape]!, high: 29 }),
  pieces(shape) {
    const base = mount(shape, 32)
    const tank = (y: number, high: number): Piece[] => [
      ['ice', bar('z', [-15, y], [[12, 8], [high, 8], [high + 5, 4]], 8)],
      [TRIM[shape]!, ring('z', 20, [-15, y], 8.2, 1, 8)]
    ]
    const nozzle = (long: number, wide: number): Piece[] => [
      ['white', box([-8, 12], [-7, 7], [26, 42])],
      ['white', bar('x', [0, 34], [[12, 4], [long - 8, 5], [long, wide]], 10)],
      ['cold', bar('x', [0, 34], [[long, wide * 0.55], [long + 11, 0]], 5)]
    ]
    if (shape === 0) return [...base, ...tank(0, 40), ...nozzle(28, 7)]
    if (shape === 1) return [...base, ...both(s => tank(10 * s, 42)), ...nozzle(36, 9), ['copper', ring('x', 24, [0, 34], 6.6, 1.2, 10)]]
    if (shape === 2)
      return [
        ...base,
        ...both(s => tank(12 * s, 44)),
        ...nozzle(38, 10),
        ['brass', ring('x', 26, [0, 34], 15, 1.8, 12)],
        ...both((s): Piece[] => [['brass', box([24, 28], on(s, 5, 14), [33, 35])]]),
        ...Array.from({ length: 6 }, (_, i): Piece => {
          const angle = ((i + 0.5) / 6) * Math.PI * 2
          return ['cold', bar('x', [Math.cos(angle) * 15, 34 + Math.sin(angle) * 15], [[24, 3], [29, 3.6], [42, 0]], 5)]
        })
      ]
    return [
      ...base,
      ...both(s => tank(14 * s, 40)),
      ['white', bar('z', [4, 0], [[24, 7], [32, 17], [35, 17]], 12)],
      ['gold', ring('z', 35, [4, 0], 17, 1.8, 12)],
      ['cold', stone(4, 0, [32, 78], 10)],
      ...Array.from({ length: 6 }, (_, i): Piece => {
        const angle = (i / 6) * Math.PI * 2
        const [x, y] = [Math.cos(angle), Math.sin(angle)]
        return ['cold', stone(4 + x * 13, y * 13, [34, i % 2 ? 52 : 60], 4, [x * 7, y * 7])]
      }),
      ['gold', ring('z', 56, [4, 0], 17, 1.3, 14)]
    ]
  }
}

/** A mast wound with copper and the ball that lightning leaves: more windings, small balls around it, and rings of light. */
const coil: Look = {
  lamps: shape => ({ back: -20 - shape * 2.5, side: 20 + shape * 2.5, high: 9 }),
  pieces(shape) {
    const [turns, ball, top] = [[3, 8, 50], [4, 10, 55], [5, 11, 58], [5, 13, 60]][shape]!
    const wide = 20 + shape * 2.5
    const orb = (x: number, y: number, z: number, size: number): Piece => [
      'violet',
      bar('z', [x, y], [[z - size, size * 0.4], [z - size * 0.55, size * 0.85], [z, size], [z + size * 0.55, size * 0.85], [z + size, size * 0.4]], 8)
    ]
    return [
      ['dark', bar('z', [0, 0], [[0, wide], [6, wide * 0.9]], 8)],
      ['dark', box([-wide, wide], [-wide, wide], [5, 7])],
      ['steel', bar('z', [0, 0], [[7, 7], [top! - ball! * 0.6, 4.5]], 8)],
      ...Array.from({ length: turns! }, (_, i): Piece => ['copper', ring('z', 14 + i * 7, [0, 0], 14 + shape - i * 1.5, 2.1, 12)]),
      orb(0, 0, top!, ball!),
      ...(shape === 2
        ? [0, 1, 2].flatMap((i): Piece[] => {
            const angle = (i / 3) * Math.PI * 2
            const [x, y] = [Math.cos(angle) * 20, Math.sin(angle) * 20]
            return [
              ['brass', bar('z', [x, y], [[6, 2.4], [34, 1.8]], 6)],
              orb(x, y, 38, 5)
            ]
          })
        : []),
      ...(shape === 1 ? [['copper', ring('z', top!, [0, 0], ball! + 4, 1.2, 12)] as const] : []),
      ...(shape === 3
        ? [
            ['gold', ring('z', top!, [0, 0], 23, 1.6, 16)] as const,
            ['gold', ring('x', 0, [0, top!], 23, 1.6, 16)] as const,
            ...[0, 1, 2, 3].flatMap((i): Piece[] => {
              const angle = ((i + 0.5) / 4) * Math.PI * 2
              const [x, y] = [Math.cos(angle) * 23, Math.sin(angle) * 23]
              return [
                ['gold', bar('z', [x, y], [[6, 3], [30, 2]], 6)],
                orb(x, y, 35, 5.5)
              ]
            })
          ]
        : [])
    ]
  }
}

/** Two rails with light between them: longer, four of them with cells at the back, and a long gun with fins. */
const rail: Look = {
  lamps: shape => ({ back: [-26, -30, -32, -36][shape]!, side: [10, 12, 15, 15][shape]!, high: 33 }),
  pieces(shape) {
    const long = [52, 66, 76, 92][shape]!
    const back = [-26, -30, -32, -36][shape]!
    const clamps = [2, 3, 4, 5][shape]!
    const half = shape > 1 ? 7 : 5
    return [
      ...mount(shape, 28),
      [shape === 3 ? 'dark' : 'steel', box([back, 6], [-10 - shape, 10 + shape], [20, 39 + shape * 2])],
      ...both((s): Piece[] => [
        ['dark', box([6, long], on(s, half, half + 4), shape > 1 ? [32, 39] : [23, 37])],
        ...(shape > 1 ? [['dark', box([6, long], on(s, half, half + 4), [21, 28])] as const] : []),
        ...(shape > 1 ? [0, 1, 2].map((i): Piece => ['green', box([back + 5 + i * 9, back + 10 + i * 9], on(s, 10 + shape, 12 + shape), [24, 36])]) : []),
        ...(shape === 3 ? [['gold', box([-30, 4], on(s, 13, 25), [29, 32], 0.45)] as const] : [])
      ]),
      ['green', box([6, long - 4], [-3, 3], [27.5, 32.5])],
      ...Array.from({ length: clamps }, (_, i): Piece => {
        const x = 14 + (i * (long - 24)) / (clamps - 1)
        return [TRIM[shape]!, box([x, x + 4], [-half - 6, half + 6], [19, 41])]
      }),
      ...(shape === 3
        ? [
            ['gold', box([-30, -2], [-1.5, 1.5], [45, 60], 0.4)] as const,
            ['green', bar('x', [0, 30], [[long - 4, 5], [long + 6, 0]], 6)] as const
          ]
        : [])
    ]
  }
}

/** Fuel in a tank and a nozzle with its pilot flame: two tanks, two nozzles, and three with a furnace behind them. */
const flamer: Look = {
  lamps: shape => ({ back: -25, side: [8, 10, 16, 20][shape]!, high: 31 }),
  pieces(shape) {
    const tank = (y: number, high: number): Piece[] => [
      ['red', bar('z', [-14, y], [[7, 9.5], [high, 9.5], [high + 6, 4]], 8)],
      [TRIM[shape]!, ring('z', 18, [-14, y], 9.6, 1, 8)],
      [TRIM[shape]!, ring('z', high - 5, [-14, y], 9.6, 1, 8)]
    ]
    const nozzle = (y: number, z: number, long: number, wide: number): Piece[] => [
      ['dark', bar('x', [y, z], [[4, 3.4], [long - 10, 3.4], [long, wide]], 8)],
      [TRIM[shape]!, ring('x', long, [y, z], wide, 1, 8)],
      ['hot', bar('x', [y, z], [[long - 1, wide * 0.5], [long + 3, wide * 0.6], [long + 13, 0]], 6)]
    ]
    const base = mount(shape, 24)
    if (shape === 0) return [...base, ...tank(0, 38), ['steel', box([-6, 12], [-6, 6], [19, 33])], ...nozzle(0, 26, 34, 5)]
    if (shape === 1) return [...base, ...both(s => tank(12 * s, 42)), ['steel', box([-6, 14], [-8, 8], [18, 35])], ...nozzle(0, 26, 42, 7)]
    if (shape === 2)
      return [
        ...base,
        ...both(s => [...tank(14 * s, 46), ...nozzle(8 * s, 26, 46, 6.5)]),
        ['steel', box([-6, 16], [-14, 14], [17, 36], 0.1)],
        ['brass', box([-4, 10], [-5, 5], [36, 40])]
      ]
    return [
      ...base,
      ...both(s => [...tank(16 * s, 50), ...nozzle(12 * s, 24, 50, 6.5)]),
      ...nozzle(0, 36, 56, 8.5),
      ['dark', box([-8, 16], [-18, 18], [15, 44], 0.1)],
      ['amber', box([-5, 8], [-18.7, 18.7], [22, 27])],
      ['gold', box([-6, 12], [-6, 6], [44, 48])],
      ['dark', bar('z', [-14, 0], [[14, 7], [60, 5.5]], 8)],
      ['hot', bar('z', [-14, 0], [[60, 4.4], [61, 4.4]], 8)],
      ['gold', ring('z', 59, [-14, 0], 6, 1.3, 8)]
    ]
  }
}

/** In the order of the rules' TURRET_KINDS. */
export const LOOKS = { gun, cannon, frost, coil, rail, flamer } as const satisfies Record<string, Look>
export type TurretLook = keyof typeof LOOKS

/** Three lamps in a row, on the back and on both sides: whoever looks at a turret sees one of the rows. */
function lamps(level: number, { back, side, high }: ReturnType<Look['lamps']>): Piece[] {
  const lit = lampsOf(level)
  const shine: Paint = level === LEVELS ? 'amber' : 'on'
  const [low, top] = [high - 2.6, high + 2.6]
  const row = [0, 1, 2].flatMap((i): Piece[] => {
    const paint = i < lit ? shine : 'off'
    const across = (i - 1) * 7.5
    return [
      [paint, box([back - 1.6, back], [across - 2.6, across + 2.6], [low, top])],
      ...both((s): Piece[] => [[paint, box([across - 2.6, across + 2.6], on(s, side, side + 1.6), [low, top])]])
    ]
  })
  // Each row sits on a plate that reaches in to the turret.
  return [
    ...row,
    ['dark', box([back, back + 5], [-12, 12], [low - 1.6, top + 1.6])],
    ...both((s): Piece[] => [['dark', box([-12, 12], on(s, side - 4, side), [low - 1.6, top + 1.6])]])
  ]
}

const byPaint = (pieces: readonly Piece[]): Map<Paint, Triangle[]> => {
  const out = new Map<Paint, Triangle[]>()
  for (const [paint, triangles] of pieces) out.set(paint, [...(out.get(paint) ?? []), ...triangles])
  return out
}
const shapePieces = (kind: TurretLook, shape: Shape) => LOOKS[kind].pieces(shape)
const lampPieces = (kind: TurretLook, level: number) => lamps(level, LOOKS[kind].lamps(turretShape(level) as Shape))

/** What a turret is made of at a level, by paint. */
export const piecesOf = (kind: TurretLook, level: number): Map<Paint, Triangle[]> =>
  byPaint([...shapePieces(kind, turretShape(level) as Shape), ...lampPieces(kind, level)])

export function turret(kind: TurretLook): Model {
  const shapes = SHAPE_LEVELS.map((_, shape) => byPaint(shapePieces(kind, shape as Shape)))
  const lit = Array.from({ length: LEVELS }, (_, i) => byPaint(lampPieces(kind, i + 1)))
  const paints = [...new Set([...shapes, ...lit].flatMap(each => [...each.keys()]))]
  const meshes = (each: Map<Paint, Triangle[]>) =>
    [...each].map(([paint, triangles]): Mesh => ({ texture: paints.indexOf(paint), triangles }))
  return {
    name: `td_${kind}.mdl`,
    packed: true,
    bones: [{ name: 'turret', parent: -1, at: [0, 0, 0] }],
    parts: [
      { name: 'shape', variants: shapes.map(meshes) },
      { name: 'lamps', variants: lit.map(meshes) }
    ],
    textures: paints.map(painted),
    skins: [paints.map((_, i) => i)],
    sequences: [{ name: 'stands', fps: 1, frames: 1, pose: () => ({}) }],
    bounds: [
      [-64, -64, 0],
      [110, 64, 90]
    ]
  }
}
