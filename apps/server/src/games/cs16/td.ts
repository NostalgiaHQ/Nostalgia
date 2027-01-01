// Tower Defence's files on a server, beside its plugin (native/plugins/nostalgia_td.sma) and its maps, which are in the map
// pack: the builder's tablet, made here from the host's own copy of the game, and the two songs. They are put in the
// engine folder for a server that runs the mode and taken out for any other, which would send them to its players too.
import fs from 'node:fs'
import path from 'node:path'
import { CREATURE_LOOKS } from '../../../../../packages/protocol/src/towerDefence/looks.ts'
import { TD_MUSIC } from '../../../../../packages/protocol/src/towerDefence/music.ts'
import { tabletModel } from '../../../native/tablet/tablet.ts'
import { modeOf } from './modes.ts'
import type { Cs16Settings } from './settings.ts'

/** What the plugin shows in a builder's hands. Without it, they are empty. */
export const TABLET = 'models/nostalgia/v_tablet.mdl'
/** The game's own model it is made from: the bomb in the hands. */
const HANDS = 'cstrike/models/v_c4.mdl'

const songs = Object.values(TD_MUSIC).map(({ file }) => file)
/** The songs in a bundle (native/td, with their licence). */
const inBundle = (song: string): string => 'td/' + path.posix.basename(song)
export const tdFiles: readonly string[] = songs.map(inBundle)

const creatures = Object.values(CREATURE_LOOKS)
const models: readonly string[] = [
  ...new Set([
    // They name the game's folder first, and the engine looks in both.
    ...creatures
      .flatMap(({ models, rifle }) => (rifle ? [...models, rifle] : models))
      .map(model => model.slice(model.indexOf('/') + 1)),
    'models/sentry.mdl',
    'models/miniturret.mdl',
    'models/glassgibs.mdl'
  ])
]

/** What a player's game needs before joining: everything the plugin precaches, and the songs, which the page plays. */
export const tdPrecache: readonly string[] = [
  ...models,
  TABLET,
  ...['lgtning', 'zerogxplode', 'blueflare2', 'zbeam4', 'xfireball3'].map(name => `sprites/${name}.spr`),
  ...new Set(
    [
      ...creatures.map(({ dies }) => dies),
      'hgrunt/gr_mgun1.wav',
      'turret/tu_deploy.wav',
      'debris/zap4.wav',
      'turret/tu_fire1.wav',
      'weapons/explode3.wav',
      'debris/beamstart2.wav',
      'debris/zap1.wav',
      'weapons/gauss2.wav',
      'ambience/flameburst1.wav',
      'ambience/siren.wav',
      'ambience/goal_1.wav',
      'debris/glass2.wav',
      'debris/bustglass2.wav'
    ].map(sound => `sound/${sound}`)
  ),
  ...songs
]

/** Puts the mode's files in the engine folder for a server that runs it, and takes them out for one that doesn't. */
export function placeTd(
  root: string,
  settings: Pick<Cs16Settings, 'amxx' | 'folder'>,
  bundle: string | null,
  make: (hands: Uint8Array) => Uint8Array = hands => tabletModel(Buffer.from(hands))
): void {
  const game = path.join(root, 'cstrike')
  for (const file of [TABLET, ...songs]) fs.rmSync(path.join(game, file), { force: true })
  if (modeOf(settings) !== 'td') return
  const put = (file: string, data: Uint8Array) => {
    fs.mkdirSync(path.dirname(path.join(game, file)), { recursive: true })
    fs.writeFileSync(path.join(game, file), data)
  }
  if (bundle) for (const song of songs) put(song, fs.readFileSync(path.join(bundle, inBundle(song))))
  try {
    put(TABLET, make(fs.readFileSync(path.join(settings.folder, HANDS))))
  } catch {
    // Another edition's model of the bomb: the plugin then shows empty hands, and everything else works.
  }
}
