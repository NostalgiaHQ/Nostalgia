// Ultimate Sounds' files: the announcer's sounds and words, which native/plugins/ultimate_sounds.sma asks for by name.
import fs from 'node:fs'
import path from 'node:path'
import type { Mod } from './query.ts'

const wav = (names: readonly string[]): string[] => names.map(name => name + '.wav')

/** What it plays for kills and streaks. */
export const KILL_SOUNDS: readonly string[] = wav([
  'godlike9',
  'headshot9',
  'holyshit',
  'humiliation',
  'killingspree',
  'ludacrisskill',
  'megakill9',
  'monsterkill9',
  'multikill9',
  'rampage9',
  'ultrakill9',
  'wickedsick'
])
/** What it plays in a game with rounds: as one starts, and for the last players of one. */
export const ROUND_SOUNDS: readonly string[] = wav(['maytheforce9', 'oneandonly9', 'prepare'])

const WORDS = 'source/ultimate_sounds.txt'

/** The bundle's files for these sounds. */
export const announcerFiles = (sounds: readonly string[]): string[] => [
  WORDS,
  ...sounds.map(file => 'source/sounds/' + file)
]

/** Puts these sounds and the plugin's words in the game's folder. */
export function installAnnouncer(root: string, bundle: string, mod: Mod, sounds: readonly string[]): void {
  const game = path.join(root, mod)
  const target = path.join(game, 'sound/nostalgia')
  fs.mkdirSync(target, { recursive: true })
  for (const file of sounds) fs.copyFileSync(path.join(bundle, 'source/sounds', file), path.join(target, file))
  fs.copyFileSync(path.join(bundle, WORDS), path.join(game, 'addons/amxmodx/data/lang/ultimate_sounds.txt'))
}
