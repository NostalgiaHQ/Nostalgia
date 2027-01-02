// Tower Defence's own models: the turrets at their ten levels and the supply crate, as the engine reads them.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { SHAPE_LEVELS, turretBody } from '../../../packages/protocol/src/towerDefence/looks.ts'
import { TURRET_KINDS, UPGRADES } from '../../../packages/protocol/src/towerDefence/rules.ts'
import { tdModels } from '../native/build-td-models.ts'
import { writeModel } from '../native/flag/mdl.ts'
import { runsOf, type Three } from '../native/flag/strips.ts'
import { LEVELS, LOOKS, piecesOf, type TurretLook } from '../native/turrets/turrets.ts'

const FOLDER = path.join(import.meta.dirname, '../native/td')
/** What the engine has room for in one variant of a part. */
const MOST_CORNERS = 2048

/** The triangles of each variant of each part, read back from a file: by corner, in the file's own order. */
function read(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const int = (at: number) => view.getInt32(at, true)
  return Array.from({ length: int(204) }, (_, i) => {
    const part = int(208) + 76 * i
    return Array.from({ length: int(part + 64) }, (__, k) => {
      const variant = int(part + 72) + 112 * k
      const triangles: string[] = []
      // The engine lights normals mesh after mesh, by each one's own count, and a corner takes one of its mesh's.
      let lit = 0
      for (let mesh = 0; mesh < int(variant + 72); mesh++) {
        let at = int(int(variant + 76) + 20 * mesh + 4)
        const from = lit
        lit += int(int(variant + 76) + 20 * mesh + 12)
        for (;;) {
          const count = view.getInt16(at, true)
          at += 2
          if (!count) break
          const corners = Array.from({ length: Math.abs(count) }, (___, n) => {
            const normal = view.getInt16(at + 8 * n + 2, true)
            assert.ok(normal >= from && normal < lit, 'a corner is lit by another mesh')
            const place = int(variant + 88) + 12 * view.getInt16(at + 8 * n, true)
            return [0, 4, 8].map(by => view.getFloat32(place + by, true).toFixed(2)).join()
          })
          at += 8 * corners.length
          for (let n = 2; n < corners.length; n++) {
            const [a, b, c] = [corners[count < 0 ? 0 : n - 2]!, corners[n - 1]!, corners[n]!]
            triangles.push(turned(count < 0 || n % 2 === 0 ? [a, b, c] : [b, a, c]))
          }
        }
      }
      assert.equal(lit, int(variant + 92))
      return { triangles, corners: int(variant + 80), normals: lit }
    })
  })
}
/** A triangle by its corners, whichever of them comes first. */
const turned = (corners: readonly string[]): string => {
  const first = corners.indexOf(corners.toSorted()[0]!)
  return [...corners.slice(first), ...corners.slice(0, first)].join(' ')
}

test('the bundled models are what the script writes', () => {
  for (const model of tdModels())
    assert.deepEqual(new Uint8Array(fs.readFileSync(path.join(FOLDER, model.name))), writeModel(model), model.name)
})

test('there is a model for every turret of the rules, with a look for every level', () => {
  assert.deepEqual(Object.keys(LOOKS), TURRET_KINDS)
  assert.equal(LEVELS, UPGRADES.levels)
  for (const kind of TURRET_KINDS as TurretLook[]) {
    const looks = Array.from({ length: LEVELS }, (_, i) =>
      JSON.stringify([...piecesOf(kind, i + 1)].map(([paint, triangles]) => [paint, triangles.length]))
    )
    assert.equal(new Set(looks).size, LEVELS, `two levels of the ${kind} look the same`)
  }
})

test("the plugin picks a level's shape and lamps as the models have them", () => {
  const bodies = Array.from({ length: LEVELS }, (_, i) => turretBody(i + 1))
  assert.deepEqual(
    bodies.map(body => [body % SHAPE_LEVELS.length, Math.floor(body / SHAPE_LEVELS.length)]),
    [0, 0, 0, 1, 1, 1, 2, 2, 2, 3].map((shape, lamps) => [shape, lamps])
  )
  const plugin = fs.readFileSync(path.join(import.meta.dirname, '../native/plugins/nostalgia_td.sma'), 'utf8')
  assert.match(plugin, /body_of\(level\) return \(level - 1\) \/ 3 \+ 4 \* \(level - 1\)/)
  assert.deepEqual(
    bodies,
    bodies.map((_, i) => Math.floor(i / 3) + 4 * i)
  )
})

test('a file holds every triangle of its model once, the right way round, and fits the engine', () => {
  for (const model of tdModels()) {
    const parts = read(writeModel(model))
    model.parts.forEach((part, p) =>
      part.variants.forEach((meshes, v) => {
        const { triangles, corners, normals } = parts[p]![v]!
        assert.ok(Math.max(corners, normals) <= MOST_CORNERS, `${model.name}: ${corners} corners`)
        const made = meshes.flatMap(mesh =>
          mesh.triangles.map(([a, b, c]) =>
            turned([a, c, b].map(({ at }) => at.map(n => Math.fround(n).toFixed(2)).join()))
          )
        )
        assert.deepEqual(triangles.toSorted(), made.toSorted(), `${model.name}, ${part.name} ${v}`)
      })
    )
  }
})

test('a model says how large it is, and has the variants of all its parts side by side', () => {
  for (const model of tdModels()) {
    const bytes = writeModel(model)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const box = (at: number) => Array.from({ length: 6 }, (_, i) => view.getFloat32(at + 4 * i, true))
    assert.deepEqual([box(88), box(112)], [model.bounds.flat(), model.bounds.flat()])
    let next = view.getInt32(view.getInt32(208, true) + 72, true)
    model.parts.forEach((part, i) => {
      assert.equal(view.getInt32(view.getInt32(208, true) + 76 * i + 72, true), next)
      next += 112 * part.variants.length
    })
  }
})

test('triangles that share edges become one strip or fan', () => {
  const square: Three[] = [
    [0, 1, 2],
    [2, 1, 3],
    [2, 3, 4]
  ]
  assert.deepEqual(runsOf(square), [{ fan: false, corners: [0, 1, 2, 3, 4] }])
  const round: Three[] = [
    [9, 0, 1],
    [9, 1, 2],
    [9, 2, 3],
    [9, 3, 0]
  ]
  assert.deepEqual(runsOf(round), [{ fan: true, corners: [9, 0, 1, 2, 3, 0] }])
  assert.equal(runsOf([...square, [7, 8, 6]]).length, 2)
})
