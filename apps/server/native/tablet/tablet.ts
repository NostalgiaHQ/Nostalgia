// The builder's tablet of Tower Defence (design/tower-defence.html, H1), as the model a player sees in their hands: the
// game's own hands, with our tablet where the bomb was. Its screen's corners are the model's four attachments, which the
// game moves with it, so Nostalgia's page can draw the live map on it (apps/web/lib/game/td/tablet.ts).
//
// In the bomb's own directions: x is down the tablet, towards the player; y runs from the left hand to the right one; z
// is out of the screen.
import { type Corner, type Triangle, writeMeshes, Writer, writeTexture } from '../flag/mdl.ts'
import { after, anglesOf, ARMS, BONE, type Bone, HELD_BY, type Matrix, placed, type Point, readHands, TEXTURE, turned, undone } from './hands.ts'
import { body, BODY, glass, GLASS } from './paint.ts'

/** The model's sequences, by their place in the file. Any other number a weapon asks for shows the first. */
export const SEQUENCES = ['holds', 'takes out'] as const

const SIZE = { top: -2.7, bottom: 2.3, left: -4.9, right: 2.5 } as const
const THICK = { back: -0.25, front: 0.85 } as const
const SCREEN = { top: -2.15, bottom: 1.75, left: -4.05, right: 1.65 } as const
const CORNER = 0.55

/** Where the tablet's own point 0, 0, 0 is before the eye, and the way it is turned. */
const HELD: Matrix = facing([9.6, 3.9, -3.9], { out: [-0.74, -0.24, 0.62], along: [-0.16, -1, -0.05] })
/** How each hand moves to hold the tablet's sides instead of the bomb's ends: a turn in its plane about the grip, and a shift. */
const GRIPS = {
  left: { at: [0, -3, 0], turn: 0.15, shift: [0.3, -0.95, 0] },
  right: { at: [0.4, 1.6, 0], turn: -0.9, shift: [0.3, 0.4, 0.1] }
} as const satisfies Record<'left' | 'right', { at: Point; turn: number; shift: Point }>

function facing(at: Point, { out, along }: { out: Point; along: Point }): Matrix {
  const unit = (p: Point): Point => {
    const long = Math.hypot(...p)
    return [p[0] / long, p[1] / long, p[2] / long]
  }
  const cross = (a: Point, b: Point): Point => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ]
  const z = unit(out)
  const x = unit(cross(along, z))
  const y = cross(z, x)
  return [x[0], y[0], z[0], at[0], x[1], y[1], z[1], at[1], x[2], y[2], z[2], at[2]]
}

/** Each arm as it holds the tablet. */
function arms(bones: readonly Bone[]): Record<'left' | 'right', Matrix> {
  const was = undone(placed(bones, HELD_BY))
  const arm = (side: 'left' | 'right') => {
    const { at, turn, shift } = GRIPS[side]
    const back = turned([0, 0, 0], [-at[0], -at[1], -at[2]])
    const grip = after(turned([0, 0, turn], [at[0] + shift[0], at[1] + shift[1], at[2] + shift[2]]), back)
    return after(after(HELD, after(grip, was)), placed(bones, ARMS[side]))
  }
  return { left: arm('left'), right: arm('right') }
}

type Spot = readonly [x: number, y: number]
/** The tablet's outline with its corners cut, a little inside itself, anticlockwise from the front. */
function outline(inset: number): Spot[] {
  const [top, bottom] = [SIZE.top + inset, SIZE.bottom - inset]
  const [left, right] = [SIZE.left + inset, SIZE.right - inset]
  const cut = CORNER - inset * 0.4
  return [
    [bottom, left + cut],
    [bottom, right - cut],
    [bottom - cut, right],
    [top + cut, right],
    [top, right - cut],
    [top, left + cut],
    [top + cut, left],
    [bottom - cut, left]
  ]
}

const TEXTURES = { body: 3, glass: 4 } as const
/** The body's picture is the tablet from the front; its sides take the picture's rim. */
const onBody = ([x, y]: Spot): readonly [s: number, t: number] => [
  ((y - SIZE.left) / (SIZE.right - SIZE.left)) * (BODY.width - 1),
  ((x - SIZE.top) / (SIZE.bottom - SIZE.top)) * (BODY.height - 1)
]
const corner = (spot: Spot, z: number, [s, t] = onBody(spot)): Corner => ({
  at: [spot[0], spot[1], z],
  bone: HELD_BY,
  s: Math.min(BODY.width - 1, Math.max(0, s)),
  t: Math.min(BODY.height - 1, Math.max(0, t))
})

/** The body: from the back's rim out to the widest, up, in to the front's rim, and both faces. */
function bodyTriangles(): Triangle[] {
  const { back, front } = THICK
  const rings = [
    { inset: 0.3, z: back },
    { inset: 0, z: back + 0.25 },
    { inset: 0, z: front - 0.22 },
    { inset: 0.16, z: front }
  ]
  const at = rings.map(({ inset, z }) => outline(inset).map(spot => corner(spot, z)))
  const sides = at.slice(1).flatMap((upper, ring) =>
    upper.flatMap((c, i): Triangle[] => {
      const next = (i + 1) % upper.length
      const [a, b, d] = [at[ring]![i]!, at[ring]![next]!, upper[next]!]
      return [
        [a, b, d],
        [a, d, c]
      ]
    })
  )
  const fan = (ring: Corner[], turn: boolean) =>
    ring.slice(2).map((c, i): Triangle => (turn ? [ring[0]!, c, ring[i + 1]!] : [ring[0]!, ring[i + 1]!, c]))
  return [...sides, ...fan(at[3]!, false), ...fan(at[0]!, true)]
}

/** The screen's corners: top left, top right, bottom right, bottom left. */
const CORNERS: readonly Spot[] = [
  [SCREEN.top, SCREEN.left],
  [SCREEN.top, SCREEN.right],
  [SCREEN.bottom, SCREEN.right],
  [SCREEN.bottom, SCREEN.left]
]
const ABOVE = 0.03
function screenTriangles(): Triangle[] {
  const st = [
    [0, 0],
    [GLASS.width - 1, 0],
    [GLASS.width - 1, GLASS.height - 1],
    [0, GLASS.height - 1]
  ] as const
  const [a, b, c, d] = CORNERS.map((spot, i) => ({
    at: [spot[0], spot[1], THICK.front + ABOVE] as Point,
    bone: HELD_BY,
    s: st[i]![0],
    t: st[i]![1]
  }))
  return [
    [a!, d!, c!],
    [a!, c!, b!]
  ]
}

const FULLBRIGHT = 4
const LOOPING = 1
const MOVE_STEP = 0.01
/** How the tablet comes up: from this far below and ahead of where it is held, slower as it arrives. */
const TAKEN = { frames: 12, fps: 30, from: [-1.5, 0, -7.5] as Point }

/** An animation where the arms move as one and nothing else does. */
function writeMoves(out: Writer, count: number, moves: readonly Point[]): number {
  const start = out.align()
  out.reserve(12 * count)
  for (const bone of Object.values(ARMS))
    for (const axis of [0, 1, 2]) {
      const steps = moves.map(move => Math.round(move[axis]! / MOVE_STEP))
      if (steps.every(step => step === 0)) continue
      const run = out.reserve(2 + 2 * steps.length)
      out.shorts(start + 12 * bone + 2 * axis, run - (start + 12 * bone))
      out.put(run, [steps.length, steps.length])
      out.shorts(run + 2, ...steps)
    }
  return start
}

/** The tablet's model, from the game's bomb model. Throws when that isn't the one it knows. */
export function tabletModel(bomb: Uint8Array): Uint8Array {
  const { file, bones, bonesAt, textures, partAt } = readHands(bomb)
  const out = new Writer(file)
  const held = arms(bones)
  const posed = [...bones]
  const set = (bone: number, to: Matrix) => {
    posed[bone] = { ...bones[bone]!, move: [to[3]!, to[7]!, to[11]!], turn: anglesOf(to) }
  }
  set(ARMS.left, held.left)
  set(ARMS.right, held.right)
  // The tablet's bone is the left hand's: whatever that hand did to hold it better, the tablet stays where it is held.
  set(HELD_BY, after(undone(placed(posed, bones[HELD_BY]!.parent)), HELD))
  posed.forEach(({ move, turn }, i) => {
    out.floats(bonesAt + BONE * i + 64, ...move, ...turn)
    out.floats(bonesAt + BONE * i + 88, MOVE_STEP, MOVE_STEP, MOVE_STEP)
  })

  const rises = Array.from({ length: TAKEN.frames }, (_, frame): Point => {
    const left = (1 - frame / (TAKEN.frames - 1)) ** 2.4
    return [TAKEN.from[0] * left, TAKEN.from[1] * left, TAKEN.from[2] * left]
  })
  const moves = [writeMoves(out, bones.length, [[0, 0, 0]]), writeMoves(out, bones.length, rises)]
  out.align()
  const sequencesAt = out.reserve(176 * SEQUENCES.length)
  SEQUENCES.forEach((name, i) => {
    const at = sequencesAt + 176 * i
    out.name(at, name, 32)
    out.floats(at + 32, i ? TAKEN.fps : 1)
    out.ints(at + 36, i ? 0 : LOOPING)
    out.ints(at + 56, i ? TAKEN.frames : 1)
    out.ints(at + 120, 1, moves[i]!)
  })

  const attachmentsAt = out.reserve(88 * CORNERS.length)
  CORNERS.forEach((spot, i) => {
    out.ints(attachmentsAt + 88 * i + 36, HELD_BY)
    out.floats(attachmentsAt + 88 * i + 40, spot[0], spot[1], THICK.front + ABOVE)
  })

  const variantAt = out.reserve(112)
  const rest = bones.map(() => ({ at: [0, 0, 0] as Point }))
  const meshes = [
    { texture: TEXTURES.body, triangles: bodyTriangles() },
    { texture: TEXTURES.glass, triangles: screenTriangles() }
  ]
  writeMeshes(out, variantAt, 'tablet', meshes, rest)
  out.align()
  out.put(partAt, new Uint8Array(64))
  out.name(partAt, 'tablet', 64)
  out.ints(partAt + 64, 1, 1, variantAt)

  const texturesAt = out.reserve(TEXTURE * 5)
  textures.forEach((entry, i) => out.put(texturesAt + TEXTURE * i, entry))
  const skinAt = out.reserve(12)
  out.shorts(skinAt, 0, 1, 2, TEXTURES.body, TEXTURES.glass)
  writeTexture(out, texturesAt + TEXTURE * TEXTURES.body, body())
  writeTexture(out, texturesAt + TEXTURE * TEXTURES.glass, glass(), FULLBRIGHT)

  out.put(8, new Uint8Array(64))
  out.name(8, 'v_tablet.mdl', 64)
  out.ints(72, out.length)
  out.ints(164, SEQUENCES.length, sequencesAt)
  out.ints(180, 5, texturesAt)
  out.ints(192, 5, 1, skinAt)
  out.ints(212, CORNERS.length, attachmentsAt)
  return out.done()
}
