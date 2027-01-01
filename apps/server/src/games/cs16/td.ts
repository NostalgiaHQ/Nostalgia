// What Tower Defence adds to a server beside its plugin (native/plugins/nostalgia_td.sma) and its maps, which are in the map
// pack: the builder's tablet and the two songs. Only their names: the play pages' server side reads them too. placeTd.ts
// puts the files in place.
import path from 'node:path'
import { CREATURE_LOOKS } from '../../../../../packages/protocol/src/towerDefence/looks.ts'
import { TD_MUSIC } from '../../../../../packages/protocol/src/towerDefence/music.ts'

/** What the plugin shows in a builder's hands. Without it, they are empty. */
export const TABLET = 'models/nostalgia/v_tablet.mdl'

export const songs = Object.values(TD_MUSIC).map(({ file }) => file)
/** The songs in a bundle (native/td, with their licence). */
export const inBundle = (song: string): string => 'td/' + path.posix.basename(song)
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
