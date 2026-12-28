// Capture the Flag's files: the flag's model, the announcer's lines and where each map has its flags and teams, which
// native/plugins/nostalgia_ctf.sma asks for by name. All but the model come from AG Mod X (native/README.md).
import fs from 'node:fs'
import path from 'node:path'
import { FLAG_MAPS } from './maps.ts'

/** Each file in the bundle, and where it goes in the game's folder. */
const FILES: readonly (readonly [from: string, to: string])[] = [
  ['source/models/flag.mdl', 'models/nostalgia/flag.mdl'],
  ...[
    'youhaveflag',
    'teamhaveflag',
    'enemyhaveflag',
    'bluescores',
    'blueflagstolen',
    'blueflagreturned',
    'redscores',
    'redflagstolen',
    'redflagreturned'
  ].map(line => [`source/ctf/sounds/${line}.wav`, `sound/nostalgia/ctf/${line}.wav`] as const),
  ...FLAG_MAPS.map(map => [`source/ctf/places/${map}.ctf`, `addons/amxmodx/data/ctf/${map}.ctf`] as const)
]

/** The bundle's files for the mode. */
export const flagFiles = (): string[] => FILES.map(([from]) => from)

/** Puts them in the game's folder, once AMX Mod X is there. */
export function installFlags(root: string, bundle: string): void {
  for (const [from, to] of FILES) {
    const target = path.join(root, 'valve', to)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(path.join(bundle, from), target)
  }
}
