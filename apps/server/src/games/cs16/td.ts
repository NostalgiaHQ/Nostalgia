// What Tower Defence adds to a server beside its plugin (native/plugins/nostalgia_td.sma) and its maps, which are in the map
// pack: the builder's tablet, the turrets, the supply crate and the two songs. Only their names: the play pages' server side
// reads them too. placeTd.ts puts the files in place.
import path from 'node:path'
import { CREATURE_LOOKS, turretModel } from '../../../../../packages/protocol/src/towerDefence/looks.ts'
import { TD_MUSIC } from '../../../../../packages/protocol/src/towerDefence/music.ts'
import { TURRET_KINDS } from '../../../../../packages/protocol/src/towerDefence/rules.ts'

/** What the plugin shows in a builder's hands. Without it, they are empty. */
export const TABLET = 'models/nostalgia/v_tablet.mdl'

/** The looks name the game's folder first, and the engine looks in both. */
const inMod = (file: string): string => file.slice(file.indexOf('/') + 1)
/** Our own models (native/build-td-models.ts): each turret at its ten levels, and the crate that comes by parachute. */
const ownModels = [...TURRET_KINDS.map(turretModel).map(inMod), 'models/nostalgia/td_crate.mdl']
const songs = Object.values(TD_MUSIC).map(({ file }) => file)
/** What a bundle has for the mode (native/td, with the songs' licence), by its name in the game's folder. */
export const bundled: readonly string[] = [...ownModels, ...songs]
export const inBundle = (file: string): string => 'td/' + path.posix.basename(file)
export const tdFiles: readonly string[] = bundled.map(inBundle)

const creatures = Object.values(CREATURE_LOOKS)
const models: readonly string[] = [
  ...new Set([
    ...creatures.flatMap(({ models, rifle }) => (rifle ? [...models, rifle] : models)).map(inMod),
    'models/glassgibs.mdl'
  ])
]

/** What a player's game needs before joining: everything the plugin precaches, and the songs, which the page plays. */
export const tdPrecache: readonly string[] = [
  ...models,
  ...ownModels,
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
      'debris/wood2.wav',
      'debris/bustcrate1.wav',
      'debris/glass2.wav',
      'debris/bustglass2.wav'
    ].map(sound => `sound/${sound}`)
  ),
  ...songs
]
