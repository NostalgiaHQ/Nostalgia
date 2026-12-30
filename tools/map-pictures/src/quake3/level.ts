// A Quake III Arena map as ../adverts/choose.ts takes it: the faces a sign may go on, and the places players start from.
import type { Scene } from "../adverts/choose";
import type { WallFace } from "../adverts/walls";
import type { Quake3Map } from "./bsp";

/** Where a player surely gets to, beside where they start: the things to pick up, and where pads and teleporters go. */
const REACHED = /^(info_player_|item_|weapon_|ammo_|holdable_|team_CTF_|misc_teleporter_dest|target_position)/;

/** Shaders that move, burn or shine: not walls. */
const EFFECT = /\/(sfx|liquids|skies|effects|common|flares)\//;

/** Every triangle of the flat faces is a face of its own: together they make the wall again. */
export function quake3Scene(map: Quake3Map): Scene {
  const faces: WallFace[] = map.flat
    .filter(({ shader }) => !EFFECT.test(`/${shader}`))
    .flatMap(({ shader, normal, triangles }) =>
      triangles.map((triangle) => ({
        points: triangle.map((corner) => corner.at),
        normal,
        texture: shader.replace(/^textures\//, ""),
      })),
    );
  const entities = map.entities
    .filter((thing) => REACHED.test(thing.classname ?? ""))
    .map((thing) => ({ ...thing, classname: "info_player_deathmatch" }));
  return { faces, entities };
}
