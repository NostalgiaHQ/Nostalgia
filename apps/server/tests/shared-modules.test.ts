// The modules this app takes from the repository's packages. It is installed by itself, in its own workflow and in the
// Docker image, without what those packages depend on. A check in the whole repository can't tell: everything is there.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const root = path.resolve(import.meta.dirname, '..')
const IMPORTED = /^(?:import|export)\s+(?:[^'"=]*?\sfrom\s+)?['"]([^'"]+)['"]/gm

const importsOf = (file: string): string[] =>
  [...fs.readFileSync(file, 'utf8').matchAll(IMPORTED)].map(([, name = '']) => name)

/** The file a relative import names. Inside the packages some leave the ending out. */
const resolved = (from: string, name: string): string => {
  const file = path.resolve(path.dirname(from), name)
  return path.extname(file) ? file : `${file}.ts`
}

const isOutside = (file: string): boolean => path.relative(root, file).startsWith('..')

test('what the app shares with the repository needs nothing the app does not install', () => {
  const sources = fs
    .readdirSync(path.join(root, 'src'), { recursive: true, encoding: 'utf8' })
    .filter(name => /\.tsx?$/.test(name))
    .map(name => path.join(root, 'src', name))
  const waiting = [...sources]
  const seen = new Set(waiting)
  const missing: string[] = []
  let shared = 0
  for (let file = waiting.pop(); file; file = waiting.pop()) {
    const outside = isOutside(file)
    if (outside) shared++
    for (const name of importsOf(file)) {
      if (name.startsWith('.')) {
        const next = resolved(file, name)
        if (!/\.tsx?$/.test(next) || seen.has(next)) continue
        seen.add(next)
        waiting.push(next)
      } else if (outside && !name.startsWith('node:')) missing.push(`${path.relative(root, file)} needs ${name}`)
    }
  }
  assert.ok(shared > 5, 'the shared modules were not found')
  assert.deepEqual(missing, [])
})
