// Sorts a build's files into the parts the Docker image copies one by one (Dockerfile). Each part is a layer, so an
// update sends only the parts that changed: new code goes out without the skies, map pictures and engines beside it.
//   node scripts/image-parts.ts <build> <parts>
// moves <build>/web/art/x.webp to <parts>/pictures/web/art/x.webp, and so on.
import fs from 'node:fs'
import path from 'node:path'
import { isEntry } from './entry.ts'

/** The parts, with what changes least first. */
export const PARTS = ['engines', 'skies', 'maps', 'pictures', 'code'] as const
export type Part = (typeof PARTS)[number]

const KINDS: readonly [Part | null, RegExp][] = [
  // Only developers' tools ask for source maps, and a host has none of ours open.
  [null, /\.map$/],
  // The browser builds of Xash3D and its games' clients, then of ioquake3 and ET: Legacy.
  ['engines', /^(engine|client|dod|halflife)\/|^[^/]+\/(ioquake3|etjs)\./],
  ['skies', /^direct\/skies\//],
  ['maps', /^page\/maps\//],
  ['pictures', /\.(webp|avif|jpg|png|svg|woff2)(\.gz)?$/]
]

/** The part `file` (from the build's folder, with /) belongs to, or null for one the image does without. */
export function partOf(file: string): Part | null {
  const kind = KINDS.find(([, pattern]) => pattern.test(file))
  return kind ? kind[0] : 'code'
}

/** Moves every file in `build` to its part's folder in `parts`, under the same path. */
export function splitBuild(build: string, parts: string): void {
  for (const entry of fs.readdirSync(build, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const source = path.join(entry.parentPath, entry.name)
    const file = path.relative(build, source)
    const part = partOf(file.split(path.sep).join('/'))
    if (!part) continue
    const target = path.join(parts, part, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.renameSync(source, target)
  }
}

if (isEntry(import.meta.url)) {
  const [build, parts] = process.argv.slice(2)
  if (!build || !parts) throw Error('Usage: node scripts/image-parts.ts <build> <parts>')
  splitBuild(build, parts)
}
