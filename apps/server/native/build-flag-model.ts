// Writes native/models/flag.mdl, the flag of Capture the Flag on Half-Life servers: node native/build-flag-model.ts
import fs from 'node:fs'
import path from 'node:path'
import { writeModel } from './flag/mdl.ts'
import { standard } from './flag/standard.ts'

const FILE = path.join(import.meta.dirname, 'models/flag.mdl')

if (import.meta.main) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, writeModel(standard()))
}
