// The flag of Capture the Flag on Half-Life servers: the file the engine reads, and the shape and paint it holds.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { palette, writeModel } from '../native/flag/mdl.ts'
import { logo, onPatch } from '../native/flag/paint.ts'
import { BODIES, SEQUENCES, SKINS, standard } from '../native/flag/standard.ts'

const FILE = path.join(import.meta.dirname, '../native/models/flag.mdl')

/** Reads what the engine would: every number from where the header says it is. */
function read(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const int = (at: number) => view.getInt32(at, true)
  const float = (at: number) => view.getFloat32(at, true)
  const name = (at: number) => new TextDecoder().decode(bytes.subarray(at, at + 32)).split('\0')[0]!
  const bones = Array.from({ length: int(140) }, (_, i) => {
    const at = int(144) + 112 * i
    return { name: name(at), parent: int(at + 32), rest: [0, 1, 2].map(k => float(at + 64 + 4 * k)), at }
  })
  const sequences = Array.from({ length: int(164) }, (_, i) => {
    const at = int(168) + 176 * i
    return {
      name: name(at),
      fps: float(at + 32),
      loops: int(at + 36) === 1,
      frames: int(at + 56),
      moves: int(at + 124)
    }
  })
  /** A bone's number on an axis (0 to 5) in a frame. */
  const value = (sequence: number, bone: number, axis: number, frame: number) => {
    const from = sequences[sequence]!.moves + 12 * bone
    const offset = view.getUint16(from + 2 * axis, true)
    const base = float(bones[bone]!.at + 64 + 4 * axis)
    return offset
      ? base + view.getInt16(from + offset + 2 + 2 * frame, true) * float(bones[bone]!.at + 88 + 4 * axis)
      : base
  }
  const parts = Array.from({ length: int(204) }, (_, i) => {
    const at = int(208) + 76 * i
    return Array.from({ length: int(at + 64) }, (__, k) => {
      const variant = int(at + 72) + 112 * k
      return { meshes: int(variant + 72), corners: int(variant + 80) }
    })
  })
  const textures = Array.from({ length: int(180) }, (_, i) => {
    const at = int(184) + 80 * i
    return {
      name: name(at),
      width: int(at + 68),
      height: int(at + 72),
      end: int(at + 76) + int(at + 68) * int(at + 72) + 768
    }
  })
  const skins = Array.from({ length: int(196) }, (_, i) =>
    Array.from({ length: int(192) }, (__, k) => view.getInt16(int(200) + 2 * (int(192) * i + k), true))
  )
  return {
    magic: name(0).slice(0, 4),
    version: int(4),
    length: int(72),
    bones,
    sequences,
    value,
    parts,
    textures,
    skins
  }
}

test('the bundled flag is what the script writes, and the engine finds everything in it', () => {
  const bytes = writeModel(standard())
  assert.deepEqual(new Uint8Array(fs.readFileSync(FILE)), bytes)
  const model = read(bytes)
  assert.deepEqual([model.magic, model.version, model.length], ['IDST', 10, bytes.length])
  assert.deepEqual(
    model.sequences.map(s => s.name),
    [...SEQUENCES]
  )
  for (const { loops, frames } of model.sequences) assert.ok(loops && frames > 1)
  assert.equal(model.textures.at(-1)!.end, bytes.length)
  // A bone's place is told from its parent's: each row of the cloth hangs nine units under the last.
  assert.deepEqual(
    model.bones.map(b => b.parent),
    [-1, 0, 1, 2, 3, 4, 5]
  )
  assert.deepEqual(
    model.bones.slice(2).map(b => b.rest),
    Array.from({ length: 5 }, () => [0, 0, -9])
  )
})

test('each team has cloth and ends of its own, and a carried flag has no foot', () => {
  const { skins, textures, parts } = read(writeModel(standard()))
  const drawn = (skin: number) => skins[skin]!.slice(0, 3).map(i => textures[i]!.name)
  assert.deepEqual(drawn(SKINS.blue), ['steel.bmp', 'ends_blue.bmp', 'cloth_blue.bmp'])
  assert.deepEqual(drawn(SKINS.red), ['steel.bmp', 'ends_red.bmp', 'cloth_red.bmp'])
  assert.equal(parts[0]!.length, 1)
  assert.ok(parts[1]![BODIES.foot]!.corners > 0)
  assert.deepEqual(parts[1]![BODIES.noFoot], { meshes: 0, corners: 0 })
})

test('the cloth never swings into the pole, and comes round without a jump', () => {
  const { value, sequences, bones } = read(writeModel(standard()))
  const cloth = bones.slice(1).map((_, i) => i + 1)
  sequences.forEach(({ frames }, sequence) => {
    for (let frame = 0; frame < frames; frame++) {
      let [x, angle] = [0, 0]
      for (const bone of cloth) {
        if (bone === 1) x = value(sequence, bone, 0, frame)
        angle += value(sequence, bone, 4, frame)
        x -= Math.sin(angle) * 9
        assert.ok(x > 1.2, `${sequences[sequence]!.name}, frame ${frame}: row ${bone} is ${x.toFixed(2)} from the pole`)
      }
    }
    for (const bone of cloth)
      assert.ok(Math.abs(value(sequence, bone, 4, 0) - value(sequence, bone, 4, frames - 1)) < 0.001)
  })
})

test('the cloth has our logo, on a patch whose shape tells the teams apart', () => {
  assert.deepEqual(logo(64, 9), [238, 69, 64])
  assert.deepEqual(logo(64, 22), [255, 138, 52])
  assert.deepEqual(logo(64, 35), [255, 208, 70])
  assert.deepEqual(logo(66, 100), [34, 184, 167])
  assert.equal(logo(2, 2), null)
  assert.ok(onPatch('blue', 32, 32) && !onPatch('red', 32, 32))
  assert.ok(onPatch('red', 0, 55) && !onPatch('blue', 0, 55))
})

test('a palette keeps the colours of a picture that has few, and splits those of one that has many', () => {
  const few = Uint8Array.from([1, 2, 3, 200, 100, 0, 1, 2, 3])
  const { colours, pixels } = palette(few)
  const back = (p: number) => [...colours.subarray(p * 3, p * 3 + 3)]
  assert.deepEqual([...pixels].map(back), [
    [1, 2, 3],
    [200, 100, 0],
    [1, 2, 3]
  ])
  const many = Uint8Array.from({ length: 3 * 4096 }, (_, i) => ((Math.floor(i / 3) >> (4 * (i % 3))) & 15) * 17)
  const split = palette(many)
  assert.ok(Math.max(...split.pixels) === 255)
  const off = split.pixels.reduce(
    (most, p, i) => Math.max(most, ...[0, 1, 2].map(c => Math.abs(split.colours[p * 3 + c]! - many[i * 3 + c]!))),
    0
  )
  assert.ok(off <= 34, `a colour is ${off} off`)
})
