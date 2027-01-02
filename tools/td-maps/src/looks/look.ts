// What makes one map look unlike another: its textures, its sky and sun, and how its walls and yards are dressed.
import type { BaseSkins } from "../arena.ts";
import type { Entity } from "../mapFile.ts";
import type { Scene } from "../scene.ts";
import type { Random } from "../solids.ts";

export type Look = {
  /** The game's texture files it takes its own from. Every Counter-Strike has them; the map only names the textures. */
  wads: readonly string[];
  sky: string;
  /** The sun's colour and brightness, where it stands, and the light the sky itself gives. */
  sun: { light: string; yaw: number; pitch: number; sky: string };
  bases: BaseSkins;
  dress: (scene: Scene, roll: Random) => void;
  /** More entities, such as falling snow. */
  extra?: readonly Entity[];
};
