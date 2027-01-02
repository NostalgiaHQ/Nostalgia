// What the tablet's model takes from the game's own bomb model (models/v_c4.mdl): its two hands, as they hold the bomb
// when nothing happens. The bomb is the last of its three parts and has the last of its textures, so a file without it is
// the same file cut short. Only ever done on the computer that has the game; the result is never committed or shipped.

/** Row-major 3 by 4: a turn, and a move in the last column. */
export type Matrix = readonly number[]
export type Point = readonly [x: number, y: number, z: number]

const BONE = 112
const SEQUENCE = 176
const TEXTURE = 80
const PART = 76
/** The bones nothing moves but themselves: the right arm and the left one. */
export const ARMS = { right: 0, left: 18 } as const
/** The bone the bomb was fixed to, and that our tablet takes over. */
export const HELD_BY = 36

/** The turn GoldSrc makes of three angles: about x, then y, then z. */
export function turned([x, y, z]: Point, at: Point = [0, 0, 0]): Matrix {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]
  return [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, at[0],
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, at[1],
    -sy, cy * sx, cy * cx, at[2]
  ] // prettier-ignore
}

/** The three angles of a turn. */
export const anglesOf = (m: Matrix): Point => [
  Math.atan2(m[9]!, m[10]!),
  Math.asin(Math.max(-1, Math.min(1, -m[8]!))),
  Math.atan2(m[4]!, m[0]!)
]

/** One move after another: `b` first. */
export const after = (a: Matrix, b: Matrix): Matrix =>
  Array.from({ length: 12 }, (_, n) => {
    const [i, j] = [n >> 2, n % 4]
    return a[i * 4]! * b[j]! + a[i * 4 + 1]! * b[4 + j]! + a[i * 4 + 2]! * b[8 + j]! + (j === 3 ? a[i * 4 + 3]! : 0)
  })

export function undone(m: Matrix): Matrix {
  const turn = [m[0]!, m[4]!, m[8]!, 0, m[1]!, m[5]!, m[9]!, 0, m[2]!, m[6]!, m[10]!, 0]
  const at = after(turn, [1, 0, 0, m[3]!, 0, 1, 0, m[7]!, 0, 0, 1, m[11]!])
  return turn.map((value, n) => (n % 4 === 3 ? -at[n]! : value))
}

export type Bone = { parent: number; move: Point; turn: Point }
export type Hands = {
  /** The file without the bomb's textures, which are its end. */
  file: Uint8Array
  /** Each bone as the hands hold the bomb, from its parent. */
  bones: Bone[]
  bonesAt: number
  /** The textures the hands use, by their entries in the file. */
  textures: Uint8Array[]
  /** The entry of the part that was the bomb. */
  partAt: number
}

/** Reads the game's file. Throws when it is another model than the one the numbers here are for. */
export function readHands(file: Uint8Array): Hands {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  const int = (at: number) => view.getInt32(at, true)
  const word = (at: number) => new TextDecoder().decode(file.subarray(at, at + 32)).split('\0')[0]
  const [count, bonesAt, sequencesAt, texturesAt, partsAt] = [int(140), int(144), int(168), int(184), int(208)]
  if (word(0) !== 'IDST\n' || int(4) !== 10 || count !== 37 || int(180) !== 8 || int(204) !== 3)
    throw Error("This v_c4.mdl isn't the game's own.")
  if (word(bonesAt + BONE) !== 'Bone_Righthand' || word(partsAt + 2 * PART) !== 'studio')
    throw Error("This v_c4.mdl isn't the game's own.")
  // The first sequence holds still: its first frame is all of it.
  const idle = int(sequencesAt + 124)
  const bones = Array.from({ length: count }, (_, bone): Bone => {
    const at = bonesAt + BONE * bone
    const value = (axis: number) => {
      const run = view.getUint16(idle + 12 * bone + 2 * axis, true)
      const steps = run ? view.getInt16(idle + 12 * bone + run + 2, true) : 0
      return view.getFloat32(at + 64 + 4 * axis, true) + steps * view.getFloat32(at + 88 + 4 * axis, true)
    }
    return { parent: int(at + 32), move: [value(0), value(1), value(2)], turn: [value(3), value(4), value(5)] }
  })
  return {
    file: file.slice(0, int(texturesAt + 3 * TEXTURE + 76)),
    bones,
    bonesAt,
    textures: [0, 1, 2].map(i => file.slice(texturesAt + TEXTURE * i, texturesAt + TEXTURE * (i + 1))),
    partAt: partsAt + 2 * PART
  }
}

export { BONE, SEQUENCE, TEXTURE }

/** Where a bone is, in front of the eye: x ahead, y to the left, z up. */
export const placed = (bones: readonly Bone[], bone: number): Matrix => {
  const { parent, move, turn } = bones[bone]!
  const own = turned(turn, move)
  return parent < 0 ? own : after(placed(bones, parent), own)
}
