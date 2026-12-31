// The Docker image carries the engine it was built with. Nostalgia Server writes into its engine folder (configs, AMX Mod
// X, plugin data), so the engine lives in the data volume, and the image's copy goes there when the image's engine
// changes.
import fs from 'node:fs'
import path from 'node:path'
import type { GameId } from '../shared/games.ts'

/** A file the image build writes beside its engine, naming what it installed. */
export const STAMP = '.nostalgia-engine'

/** Whether a game's engine is always in the image's folder for it. The GoldSrc games' is: they all run on one. */
const ALWAYS_THERE: Readonly<Record<GameId, boolean>> = {
  cs16: true,
  quake3: false,
  hldm: true,
  dod: true,
  et: false,
  openarena: false
}

/**
 * The image's engine for a server of `game`, from the folder the image keeps each game's in. One that isn't always
 * there may be missing from a build run outside the image, which then installs it itself.
 */
export function imageEngine(game: GameId, seeds: Readonly<Record<GameId, string>>): string | null {
  const seed = seeds[game]
  return ALWAYS_THERE[game] || fs.existsSync(path.join(seed, STAMP)) ? seed : null
}

const read = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined)

/** Copies the image's engine into `root` unless it is already there. Files Nostalgia Server added to `root` stay. */
export function seedEngine(seed: string, root: string): boolean {
  const stamp = read(path.join(seed, STAMP))
  if (stamp === undefined) throw Error(`The engine in ${seed} has no ${STAMP}.`)
  if (read(path.join(root, STAMP)) === stamp) return false
  // The stamp goes last, so a copy that stops halfway is made again at the next start.
  fs.cpSync(seed, root, {
    recursive: true,
    force: true,
    preserveTimestamps: true,
    filter: source => path.basename(source) !== STAMP
  })
  fs.writeFileSync(path.join(root, STAMP), stamp)
  return true
}
