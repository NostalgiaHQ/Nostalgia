// Writes a GoldSrc studio model (.mdl, version 10): bones that move, meshes of flat triangles, paletted textures, one skin
// for each team. Only what our own models need; valve/hlsdk's engine/studio.h has the whole format.

export type Point = readonly [x: number, y: number, z: number]
/** A corner: where it is with every bone at rest, the bone it moves with, and its texel. */
export type Corner = { at: Point; bone: number; s: number; t: number }
/** Counter-clockwise from outside. */
export type Triangle = readonly [Corner, Corner, Corner]
export type Mesh = { texture: number; triangles: Triangle[] }
/** Bones come after their parents, whose index they give; -1 for none. `at` is where the bone rests in the model. */
export type Bone = { name: string; parent: number; at: Point }
/** How far a bone is from its rest: moved, and turned about x, y and z, in radians. */
export type Pose = { move?: Point; turn?: Point }
export type Sequence = { name: string; fps: number; frames: number; pose: (bone: number, frame: number) => Pose }
export type Texture = { name: string; width: number; height: number; rgb: Uint8Array }
export type Model = {
  name: string
  bones: Bone[]
  /** Parts of the body, each with the variants `pev->body` picks from. A variant may be empty. */
  parts: { name: string; variants: Mesh[][] }[]
  textures: Texture[]
  /** For each skin, the texture that stands in for each. */
  skins: number[][]
  sequences: Sequence[]
  /** Around the model in every pose. The engine doesn't draw it when this is out of sight. */
  bounds: readonly [Point, Point]
}

const HEADER = 244
const LOOPING = 1
/** One step of an animation's numbers: a hundredth of a unit, a ten-thousandth of a radian. */
const MOVE_STEP = 0.01
const TURN_STEP = 0.0001
/** A run of an animation's numbers holds at most this many. */
const LONGEST = 255

/** A file written from front to back, where a part's place is known before the part that names it; or one gone on with. */
export class Writer {
  private bytes: Uint8Array
  private view: DataView
  length: number

  constructor(before: Uint8Array = new Uint8Array(0)) {
    this.bytes = new Uint8Array(Math.max(1024, before.length * 2))
    this.bytes.set(before)
    this.view = new DataView(this.bytes.buffer)
    this.length = before.length
  }

  reserve(size: number): number {
    const at = this.length
    this.length += size
    if (this.length > this.bytes.length) {
      const larger = new Uint8Array(Math.max(this.length, this.bytes.length * 2))
      larger.set(this.bytes)
      this.bytes = larger
      this.view = new DataView(larger.buffer)
    }
    return at
  }
  align(): number {
    this.reserve((4 - (this.length % 4)) % 4)
    return this.length
  }
  ints(at: number, ...values: number[]): void {
    values.forEach((value, i) => this.view.setInt32(at + 4 * i, value, true))
  }
  floats(at: number, ...values: number[]): void {
    values.forEach((value, i) => this.view.setFloat32(at + 4 * i, value, true))
  }
  shorts(at: number, ...values: number[]): void {
    values.forEach((value, i) => this.view.setInt16(at + 2 * i, value, true))
  }
  put(at: number, values: ArrayLike<number>): void {
    this.bytes.set(values, at)
  }
  name(at: number, text: string, size: number): void {
    if (text.length >= size) throw Error(`The name ${text} is longer than ${size - 1} letters.`)
    this.put(at, new TextEncoder().encode(text))
  }
  done(): Uint8Array {
    return this.bytes.slice(0, this.length)
  }
}

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

function normal([a, b, c]: Triangle): Point {
  const [e, f] = [minus(b.at, a.at), minus(c.at, a.at)]
  const n: Point = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
  const length = Math.hypot(...n) || 1
  return [n[0] / length, n[1] / length, n[2] / length]
}

/** At most 256 colours for a picture: the ones it has, or the middles of the most even split of them. */
export function palette(rgb: Uint8Array): { colours: Uint8Array; pixels: Uint8Array } {
  const seen = new Map<number, number>()
  const key = (i: number) => (rgb[i]! << 16) | (rgb[i + 1]! << 8) | rgb[i + 2]!
  for (let i = 0; i < rgb.length; i += 3) seen.set(key(i), (seen.get(key(i)) ?? 0) + 1)
  const channel = (colour: number, c: number) => (colour >> (16 - 8 * c)) & 255
  const spread = (box: number[]) => {
    const wide = [0, 1, 2].map(c => {
      const values = box.map(colour => channel(colour, c))
      return Math.max(...values) - Math.min(...values)
    })
    const most = Math.max(...wide)
    return { most, by: wide.indexOf(most) }
  }
  const boxes = [[...seen.keys()]]
  while (boxes.length < 256) {
    const widths = boxes.map(spread)
    const next = widths.reduce((best, { most }, i) => (most > widths[best]!.most ? i : best), 0)
    const { most, by } = widths[next]!
    if (!most) break
    const box = boxes[next]!.sort((a, b) => channel(a, by) - channel(b, by))
    boxes.push(box.splice(box.length >> 1))
  }
  const colours = new Uint8Array(256 * 3)
  const place = new Map<number, number>()
  boxes.forEach((box, i) => {
    const total = box.reduce((n, colour) => n + seen.get(colour)!, 0)
    for (let c = 0; c < 3; c++)
      colours[i * 3 + c] = Math.round(box.reduce((n, colour) => n + channel(colour, c) * seen.get(colour)!, 0) / total)
    for (const colour of box) place.set(colour, i)
  })
  return { colours, pixels: Uint8Array.from({ length: rgb.length / 3 }, (_, i) => place.get(key(i * 3))!) }
}

/** A variant of a part: its corners and triangles at the end of the file, and its own entry at `at`. */
export function writeMeshes(
  out: Writer,
  at: number,
  name: string,
  meshes: readonly Mesh[],
  bones: readonly Pick<Bone, 'at'>[]
): void {
  const corners = meshes.flatMap(mesh => mesh.triangles.flat())
  const normals = meshes.flatMap(mesh => mesh.triangles.flatMap(t => [normal(t), normal(t), normal(t)]))
  const owners = Uint8Array.from(corners, corner => corner.bone)
  const cornerBones = out.reserve(corners.length)
  out.put(cornerBones, owners)
  const normalBones = out.reserve(corners.length)
  out.put(normalBones, owners)
  out.align()
  const cornersAt = out.reserve(12 * corners.length)
  corners.forEach((corner, n) => out.floats(cornersAt + 12 * n, ...minus(corner.at, bones[corner.bone]!.at)))
  const normalsAt = out.reserve(12 * normals.length)
  normals.forEach((n, k) => out.floats(normalsAt + 12 * k, ...n))
  const meshesAt = out.reserve(20 * meshes.length)
  let first = 0
  meshes.forEach((mesh, n) => {
    // Each triangle is a strip of three corners, which the format wants clockwise. A zero ends them.
    const strips = out.reserve(26 * mesh.triangles.length + 2)
    mesh.triangles.forEach((triangle, k) => {
      const turned = [0, 2, 1].flatMap(c => {
        const corner = first + 3 * k + c
        return [corner, corner, Math.round(triangle[c]!.s), Math.round(triangle[c]!.t)]
      })
      out.shorts(strips + 26 * k, 3, ...turned)
    })
    first += 3 * mesh.triangles.length
    out.align()
    out.ints(meshesAt + 20 * n, mesh.triangles.length, strips, mesh.texture, 3 * mesh.triangles.length, 0)
  })
  out.name(at, name, 64)
  out.ints(at + 72, meshes.length, meshesAt, corners.length, cornerBones, cornersAt)
  out.ints(at + 92, normals.length, normalBones, normalsAt)
}

/** A texture's pixels and colours at the end of the file, and its own entry at `at`. */
export function writeTexture(out: Writer, at: number, { name, width, height, rgb }: Texture, flags = 0): void {
  const { colours, pixels } = palette(rgb)
  const data = out.reserve(pixels.length + colours.length)
  out.put(data, pixels)
  out.put(data + pixels.length, colours)
  out.name(at, name, 64)
  out.ints(at + 64, flags, width, height, data)
}

export function writeModel(model: Model): Uint8Array {
  const { bones, textures, sequences } = model
  const out = new Writer()
  out.reserve(HEADER)

  const bonesAt = out.reserve(112 * bones.length)
  bones.forEach((bone, i) => {
    if (bone.parent >= i) throw Error(`The bone ${bone.name} comes before its parent.`)
    const at = bonesAt + 112 * i
    out.name(at, bone.name, 32)
    out.ints(at + 32, bone.parent, 0, -1, -1, -1, -1, -1, -1)
    out.floats(at + 64, ...minus(bone.at, bones[bone.parent]?.at ?? [0, 0, 0]), 0, 0, 0)
    out.floats(at + 88, MOVE_STEP, MOVE_STEP, MOVE_STEP, TURN_STEP, TURN_STEP, TURN_STEP)
  })

  const moves = sequences.map(({ name, frames, pose }) => {
    if (frames > LONGEST) throw Error(`The sequence ${name} has more than ${LONGEST} frames.`)
    const start = out.align()
    out.reserve(12 * bones.length)
    bones.forEach((_, bone) => {
      const poses = Array.from({ length: frames }, (__, frame) => pose(bone, frame))
      for (let axis = 0; axis < 6; axis++) {
        const steps = poses.map(({ move, turn }) =>
          Math.round(axis < 3 ? (move?.[axis] ?? 0) / MOVE_STEP : (turn?.[axis - 3] ?? 0) / TURN_STEP)
        )
        // A bone that rests on this axis needs no numbers.
        if (steps.every(step => step === 0)) continue
        const from = start + 12 * bone
        const run = out.reserve(2 + 2 * frames)
        out.shorts(from + 2 * axis, run - from)
        out.put(run, [frames, frames])
        out.shorts(run + 2, ...steps)
      }
    })
    return start
  })

  out.align()
  const sequencesAt = out.reserve(176 * sequences.length)
  sequences.forEach((sequence, i) => {
    const at = sequencesAt + 176 * i
    out.name(at, sequence.name, 32)
    out.floats(at + 32, sequence.fps)
    out.ints(at + 36, LOOPING)
    out.ints(at + 56, sequence.frames)
    out.floats(at + 96, ...model.bounds[0], ...model.bounds[1])
    out.ints(at + 120, 1, moves[i]!)
  })
  const groupAt = out.reserve(104)
  out.name(groupAt, 'default', 32)

  const partsAt = out.reserve(76 * model.parts.length)
  let base = 1
  model.parts.forEach((part, i) => {
    const variantsAt = out.reserve(112 * part.variants.length)
    out.name(partsAt + 76 * i, part.name, 64)
    out.ints(partsAt + 76 * i + 64, part.variants.length, base, variantsAt)
    base *= part.variants.length
    part.variants.forEach((meshes, variant) => {
      writeMeshes(out, variantsAt + 112 * variant, `${part.name}${variant}`, meshes, bones)
    })
  })

  const texturesAt = out.reserve(80 * textures.length)
  const skinsAt = out.reserve(2 * textures.length * model.skins.length)
  model.skins.forEach((skin, i) => out.shorts(skinsAt + 2 * textures.length * i, ...skin))
  out.align()
  const pixelsAt = out.length
  textures.forEach((texture, i) => writeTexture(out, texturesAt + 80 * i, texture))

  out.name(0, 'IDST', 5)
  out.ints(4, 10)
  out.name(8, model.name, 64)
  out.ints(72, out.length)
  // The eye, then the hull and the clipping box, which the engine takes from the sequences when they are zero.
  out.ints(136, 0, bones.length, bonesAt, 0, 0, 0, 0, sequences.length, sequencesAt, 1, groupAt)
  out.ints(180, textures.length, texturesAt, pixelsAt, textures.length, model.skins.length, skinsAt)
  out.ints(204, model.parts.length, partsAt)
  return out.done()
}
