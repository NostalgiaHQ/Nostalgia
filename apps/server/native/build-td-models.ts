// Writes Tower Defence's own models into native/td, one for each turret with its ten levels, and the crate:
// node native/build-td-models.ts
import fs from 'node:fs'
import path from 'node:path'
import { writeModel } from './flag/mdl.ts'
import { crate } from './turrets/crate.ts'
import { LOOKS, turret, type TurretLook } from './turrets/turrets.ts'

const FOLDER = path.join(import.meta.dirname, 'td')

export const tdModels = () => [...(Object.keys(LOOKS) as TurretLook[]).map(turret), crate()]

if (import.meta.main)
  for (const model of tdModels()) fs.writeFileSync(path.join(FOLDER, model.name), writeModel(model))
