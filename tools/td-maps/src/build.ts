// A whole map from its drawing and its look.
import { store, players, gridEntity, windowLadders } from "./arena.ts";
import { type Drawing, readDrawing } from "./drawing.ts";
import { dust } from "./looks/dust.ts";
import type { Look } from "./looks/look.ts";
import type { Entity } from "./mapFile.ts";
import { OWN_WAD } from "./ownTextures.ts";
import { Scene, SKIRT } from "./scene.ts";
import { random } from "./solids.ts";
import { CELL } from "@nostalgia/protocol/towerDefence";

export const LOOKS: Readonly<Record<string, Look>> = { td_dust: dust };
/** The textures the compiler itself needs: sky, clip, ladders. */
export const TOOL_WAD = "sdhlt.wad";

export function buildMap(name: string, drawing: Drawing = readDrawing(name), roofs = false): Entity[] {
  const look = LOOKS[name];
  if (!look) throw new Error(`no look for ${name}: ${Object.keys(LOOKS).join(", ")}`);
  const { plan } = drawing;
  const scene = new Scene(drawing, roofs);
  look.dress(scene, random(name.length * 7919 + plan.cols));
  // South of the map's sky, in a room of its own.
  const spare = store(plan, look.bases, -(plan.rows * CELL) / 2 - SKIRT - 320);
  const { light, yaw, pitch, sky } = look.sun;
  return [
    {
      keys: {
        classname: "worldspawn",
        mapversion: 220,
        wad: [OWN_WAD, ...look.wads, TOOL_WAD].join(";"),
        skyname: look.sky,
        MaxRange: 8192,
      },
      boxes: spare.boxes,
      solids: scene.world,
    },
    { keys: { classname: "func_detail", zhlt_noclip: 1 }, solids: scene.detail },
    ...(scene.masked.length
      ? [{ keys: { classname: "func_illusionary", rendermode: 4, renderamt: 255, skin: -1 }, solids: scene.masked }]
      : []),
    {
      keys: {
        classname: "light_environment",
        origin: "0 0 900",
        _light: light,
        angles: `0 ${yaw} 0`,
        pitch,
        _diffuse_light: sky,
      },
    },
    gridEntity(plan),
    ...players(plan),
    ...windowLadders(plan),
    ...scene.entities,
    ...(look.extra ?? []),
    ...spare.entities,
  ];
}
