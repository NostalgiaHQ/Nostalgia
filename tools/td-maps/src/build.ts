// A whole map from its drawing and its look.
import { store, players, gridEntity, windowLadders } from "./arena.ts";
import { type Drawing, readDrawing } from "./drawing.ts";
import { aztec } from "./looks/aztec.ts";
import { castle } from "./looks/castle.ts";
import { dust } from "./looks/dust.ts";
import type { Look } from "./looks/look.ts";
import { siauliai } from "./looks/siauliai.ts";
import { suburb } from "./looks/suburb.ts";
import { xen } from "./looks/xen.ts";
import type { Entity, Solid } from "./mapFile.ts";
import { OWN_WAD } from "./ownTextures.ts";
import type { Thing } from "./room.ts";
import { CUT, hints, Scene, type Sign, SKIRT } from "./scene.ts";
import { random } from "./solids.ts";
import { turretPieces } from "./turrets.ts";
import { eyesOf, withoutUnseen } from "./unseen.ts";
import { CELL, cellsOf, centreOf, heightOf } from "@nostalgia/protocol/towerDefence";

export const LOOKS: Readonly<Record<string, Look>> = {
  td_dust: dust,
  td_aztec: aztec,
  td_castle: castle,
  td_suburb: suburb,
  td_xen: xen,
  td_siauliai: siauliai,
};
/** The textures the compiler itself needs: sky, clip, ladders. */
export const TOOL_WAD = "sdhlt.wad";

/** How large the pieces of a map's decoration are where nothing hides any of them, in squares. */
const AIRY_CUT = 28;

type Reach = { middle: number; long: number };

/**
 * The decoration, in pieces by where it stands. In one piece with the walls, each crate and awning would cut up every face
 * around it; this way the engine also skips a whole piece when it is out of view. Players and shots pass through, and it
 * still throws shadows. Where everything is in view at once (`airy`) that gains nothing, and each piece is one more thing to
 * send to every player all the time, so there it is a few large ones.
 */
function trim(solids: readonly Solid[], airy: boolean): Entity[] {
  const size = (airy ? AIRY_CUT : CUT) * CELL;
  const pieces = new Map<string, Solid[]>();
  for (const solid of solids) {
    const points = solid.flatMap((side) => side.points);
    const [x, y, z] = ([0, 1, 2] as const).map((axis) => {
      const all = points.map((point) => point[axis]);
      return { middle: (Math.min(...all) + Math.max(...all)) / 2, long: Math.max(...all) - Math.min(...all) };
    }) as [Reach, Reach, Reach];
    // A trim along a whole street would be cut by every window beside it, so the long parts are pieces of their own, and
    // what is at roof height is another than what is at the doors.
    const kind = Math.max(x.long, y.long) > 150 ? "long" : z.middle > 180 ? "high" : "low";
    const place = [Math.floor(x.middle / size), Math.floor(y.middle / size), kind].join(" ");
    pieces.set(place, [...(pieces.get(place) ?? []), solid]);
  }
  return [...pieces.values()].map((piece) => ({
    keys: { classname: "func_illusionary", skin: -1, zhlt_noclip: 1, zhlt_lightflags: 2 },
    solids: piece,
  }));
}

/** A map's entities, and where its signs hang. */
export function makeMap(
  name: string,
  drawing: Drawing = readDrawing(name),
  roofs = false,
): { entities: Entity[]; signs: readonly Sign[]; things: readonly Thing[] } {
  const look = LOOKS[name];
  if (!look) throw new Error(`no look for ${name}: ${Object.keys(LOOKS).join(", ")}`);
  const { plan } = drawing;
  const scene = new Scene(drawing, roofs);
  look.dress(scene, random(name.length * 7919 + plan.cols));
  // South of the map's sky, in a room of its own.
  const south = -(plan.rows * CELL) / 2 - SKIRT - 320;
  const spare = store(plan, look.bases, south);
  const { light, yaw, pitch, sky } = look.sun;
  const eyes = eyesOf(plan);
  const seen = (solids: readonly Solid[]) => (roofs ? solids : solids.map((solid) => withoutUnseen(solid, eyes)));
  // Where it stands changes nothing, but it has to be inside: a map with a roof has nothing but void over it.
  const [start] = cellsOf(plan, "P");
  const [sunX, sunY] = centreOf(plan, start!);
  const entities: Entity[] = [
    {
      keys: {
        classname: "worldspawn",
        mapversion: 220,
        wad: [OWN_WAD, ...look.wads, TOOL_WAD].join(";"),
        skyname: look.sky,
        MaxRange: 8192,
      },
      boxes: spare.boxes,
      solids: [...seen(scene.world), ...hints(scene)],
    },
    ...trim(seen(scene.detail), scene.airy),
    ...(scene.masked.length
      ? [
          {
            keys: {
              classname: "func_illusionary",
              rendermode: 4,
              renderamt: 255,
              skin: -1,
              zhlt_noclip: 1,
              ...(scene.leafLight ? { _minlight: scene.leafLight } : {}),
            },
            solids: scene.masked,
          },
        ]
      : []),
    {
      keys: {
        classname: "light_environment",
        origin: `${sunX} ${sunY} ${heightOf(plan, start!) + 96}`,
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
    ...turretPieces(name, [0, south + 76, 16]),
  ];
  return { entities, signs: scene.signs, things: scene.things };
}
