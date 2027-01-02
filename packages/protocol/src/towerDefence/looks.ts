// What Tower Defence's creatures look and sound like: the game's own models, named and never shipped. The server's plugin
// gets its lists from here (td_rules.inc, written by tools/td-maps), and the page draws their pictures from the same.
import { type CreatureKind, type TurretKind, UPGRADES } from "./rules.ts";

/** Our own turrets' models, with the game's folder in front (apps/server/native/turrets). */
export const turretModel = (kind: TurretKind): string => `cstrike/models/nostalgia/td_${kind}.mdl`;
/** The levels a turret gets a new shape at. In between, its lamps tell the level: one, two or three of them lit. */
export const SHAPE_LEVELS = [1, 4, 7, 10] as const;
export const turretShape = (level: number): number => SHAPE_LEVELS.filter((from) => level >= from).length - 1;
/** Which of its model's parts a turret shows at a level, as `pev->body` has it: a shape, and the level's own lamps. */
export const turretBody = (level: number): number =>
  turretShape(level) + SHAPE_LEVELS.length * (Math.min(UPGRADES.levels, Math.max(1, level)) - 1);

/** One of a model's sequences: its number for the engine, its name for the page. */
type Walk = { at: number; name: string };
export type CreatureLook = {
  /** With the game's folder in front. More than one: those side by side differ. */
  models: readonly [string, ...string[]];
  walk: Walk;
  /** How fast it moves its legs when it walks at its own speed. */
  stride: number;
  /** From its feet to its head, and from its middle to its side, in units. */
  tall: number;
  wide: number;
  /** How far the model's own middle is over its feet: 36 for models made for players. */
  raised?: number;
  /** Which way it looks when it isn't turned, in degrees. */
  faces?: number;
  /** How high over the ground it flies; 0 for those who walk. Only kinds that fly in the rules have it. */
  hover?: number;
  /** One of this many heads (`body`) and of this many skins, by chance. `body` alone: always that one. */
  heads?: number;
  skins?: number;
  body?: number;
  dies: string;
  /** The gun in the hands of a player's model, and the streak of light behind a runner. */
  rifle?: string;
  trail?: readonly [red: number, green: number, blue: number];
  /** The page's picture, where the walk isn't the best of it. */
  picture?: { sequence?: string; frame?: number; yaw?: number; blend?: number };
};

const PLAYER = { tall: 72, wide: 16, raised: 36 } as const;
const PERSON = { tall: 72, wide: 16 } as const;
const AK47 = "cstrike/models/p_ak47.mdl";
const M4A1 = "cstrike/models/p_m4a1.mdl";
const aiming = { sequence: "ref_aim_ak47", blend: 4 } as const;
const player = (game: "cstrike" | "valve", name: string) => `${game}/models/player/${name}/${name}.mdl`;

export const CREATURE_LOOKS: Record<CreatureKind, CreatureLook> = {
  // It has no walk, and was made looking to its left.
  chicken: {
    models: ["cstrike/models/chick.mdl"],
    walk: { at: 0, name: "idle" },
    stride: 3,
    tall: 24,
    wide: 14,
    faces: 90,
    dies: "common/bodysplat.wav",
    picture: { yaw: -60 },
  },
  headcrab: {
    models: ["valve/models/headcrab.mdl"],
    walk: { at: 4, name: "run" },
    stride: 1,
    tall: 26,
    wide: 14,
    dies: "headcrab/hc_die1.wav",
  },
  houndeye: {
    models: ["valve/models/houndeye.mdl"],
    walk: { at: 3, name: "run" },
    stride: 0.8,
    tall: 40,
    wide: 18,
    dies: "houndeye/he_die1.wav",
    picture: { frame: 3 },
  },
  zombie: {
    models: ["valve/models/zombie.mdl"],
    walk: { at: 10, name: "walk" },
    stride: 1.5,
    ...PERSON,
    dies: "zombie/zo_pain2.wav",
    picture: { frame: 8 },
  },
  bullsquid: {
    models: ["valve/models/bullsquid.mdl"],
    walk: { at: 0, name: "walk" },
    stride: 2,
    tall: 56,
    wide: 36,
    dies: "bullchicken/bc_die1.wav",
  },
  garg: {
    models: ["valve/models/garg.mdl"],
    walk: { at: 4, name: "walk" },
    stride: 1,
    tall: 150,
    wide: 44,
    dies: "garg/gar_die1.wav",
    picture: { frame: 6 },
  },
  // Terrorists run as if they held a rifle, so they do.
  terrorist: {
    models: [
      player("cstrike", "leet"),
      player("cstrike", "terror"),
      player("cstrike", "arctic"),
      player("cstrike", "guerilla"),
    ],
    walk: { at: 4, name: "run" },
    stride: 0.78,
    ...PLAYER,
    dies: "player/die1.wav",
    rifle: AK47,
    trail: [255, 50, 40],
    picture: aiming,
  },
  grunt: {
    models: ["valve/models/hgrunt.mdl"],
    walk: { at: 1, name: "run" },
    stride: 0.5,
    ...PERSON,
    heads: 4,
    dies: "hgrunt/gr_die1.wav",
  },
  vortigaunt: {
    models: ["valve/models/islave.mdl"],
    walk: { at: 6, name: "run1" },
    stride: 0.7,
    ...PERSON,
    dies: "aslave/slv_die1.wav",
    picture: { sequence: "walk1" },
  },
  assassin: {
    models: ["valve/models/hassassin.mdl"],
    walk: { at: 3, name: "run" },
    stride: 0.46,
    ...PERSON,
    dies: "common/bodysplat.wav",
  },
  alienGrunt: {
    models: ["valve/models/agrunt.mdl"],
    walk: { at: 3, name: "run" },
    stride: 0.42,
    tall: 84,
    wide: 32,
    dies: "agrunt/ag_die1.wav",
  },
  gman: {
    models: ["valve/models/gman.mdl"],
    walk: { at: 6, name: "walk" },
    stride: 1.43,
    ...PERSON,
    dies: "gman/gman_mumble1.wav",
    picture: { frame: 6 },
  },
  snark: {
    models: ["valve/models/w_squeak.mdl"],
    walk: { at: 3, name: "run" },
    stride: 1.8,
    tall: 16,
    wide: 12,
    dies: "squeek/sqk_blast1.wav",
  },
  chumtoad: {
    models: ["valve/models/chumtoad.mdl"],
    walk: { at: 5, name: "hop" },
    stride: 0.9,
    tall: 24,
    wide: 13,
    skins: 3,
    dies: "common/bodysplat.wav",
  },
  stukabat: {
    models: ["valve/models/stukabat.mdl"],
    walk: { at: 10, name: "Flying_cycler" },
    stride: 1,
    tall: 50,
    wide: 24,
    hover: 130,
    dies: "boid/boid_alert1.wav",
  },
  hostage: {
    models: ["cstrike/models/hostage.mdl"],
    walk: { at: 2, name: "run" },
    stride: 0.67,
    ...PERSON,
    skins: 2,
    dies: "hostage/hos2.wav",
  },
  scientist: {
    models: ["valve/models/scientist.mdl"],
    walk: { at: 3, name: "run1" },
    stride: 0.6,
    ...PERSON,
    heads: 4,
    dies: "scientist/scream1.wav",
  },
  barney: {
    models: ["valve/models/barney.mdl"],
    walk: { at: 5, name: "run" },
    stride: 0.45,
    ...PERSON,
    body: 1,
    dies: "barney/ba_die1.wav",
  },
  worker: {
    models: ["valve/models/construction.mdl"],
    walk: { at: 7, name: "run" },
    stride: 0.63,
    ...PERSON,
    dies: "barney/ba_die2.wav",
  },
  counter: {
    models: [
      player("cstrike", "urban"),
      player("cstrike", "gsg9"),
      player("cstrike", "sas"),
      player("cstrike", "gign"),
    ],
    walk: { at: 4, name: "run" },
    stride: 0.74,
    ...PLAYER,
    dies: "player/die2.wav",
    rifle: M4A1,
    trail: [60, 130, 255],
    picture: aiming,
  },
  vip: {
    models: [player("cstrike", "vip")],
    walk: { at: 4, name: "run" },
    stride: 0.7,
    ...PLAYER,
    dies: "player/die3.wav",
  },
  floater: {
    models: ["valve/models/floater.mdl"],
    walk: { at: 0, name: "idle1" },
    stride: 1,
    tall: 50,
    wide: 18,
    hover: 110,
    dies: "common/bodysplat.wav",
  },
  forklift: {
    models: ["valve/models/forklift.mdl"],
    walk: { at: 1, name: "drive" },
    stride: 1.6,
    tall: 114,
    wide: 40,
    dies: "debris/metal2.wav",
  },
  gonarch: {
    models: ["valve/models/big_mom.mdl"],
    walk: { at: 2, name: "walk" },
    stride: 0.75,
    tall: 170,
    wide: 48,
    dies: "gonarch/gon_die1.wav",
    picture: { frame: 6 },
  },
  skeleton: {
    models: [player("valve", "skeleton")],
    walk: { at: 12, name: "run" },
    stride: 0.72,
    ...PLAYER,
    dies: "debris/flesh2.wav",
  },
  heavy: {
    models: ["valve/models/hassault.mdl"],
    walk: { at: 2, name: "creeping_walk" },
    stride: 2.5,
    ...PERSON,
    dies: "hgrunt/gr_die2.wav",
  },
  ghoul: {
    models: [player("valve", "zombie")],
    walk: { at: 13, name: "walk" },
    stride: 1.7,
    ...PLAYER,
    dies: "zombie/zo_pain1.wav",
  },
  controller: {
    models: ["valve/models/controller.mdl"],
    walk: { at: 16, name: "walk" },
    stride: 1,
    tall: 64,
    wide: 20,
    hover: 120,
    dies: "controller/con_die1.wav",
  },
  beast: {
    models: ["valve/models/friendly.mdl"],
    walk: { at: 1, name: "walk" },
    stride: 2.5,
    tall: 64,
    wide: 40,
    dies: "bullchicken/bc_die2.wav",
  },
  robot: {
    models: [player("valve", "robo")],
    walk: { at: 13, name: "walk" },
    stride: 1.5,
    ...PLAYER,
    dies: "turret/tu_die.wav",
  },
  ichthyosaur: {
    models: ["valve/models/icky.mdl"],
    walk: { at: 1, name: "swim" },
    stride: 1,
    tall: 60,
    wide: 36,
    hover: 140,
    dies: "ichy/ichy_die1.wav",
  },
  kingpin: {
    models: ["valve/models/kingpin.mdl"],
    walk: { at: 1, name: "walk" },
    stride: 1.9,
    tall: 112,
    wide: 36,
    dies: "x/x_die1.wav",
  },
  loader: {
    models: ["valve/models/loader.mdl"],
    walk: { at: 1, name: "boxwalk" },
    stride: 1.2,
    tall: 170,
    wide: 48,
    dies: "debris/metal3.wav",
  },
  apache: {
    models: ["valve/models/apache.mdl"],
    walk: { at: 0, name: "idle" },
    stride: 1,
    tall: 90,
    wide: 48,
    raised: 90,
    hover: 210,
    dies: "weapons/mortarhit.wav",
  },
};
