// Our own turrets, for the maps whose rules have them: each a piece of the map, which the server's plugin copies onto a
// turret's base and turns towards what it shoots (TURRET_PIECE in nostalgia_td.sma). They look east, as the game's models do.
import { rulesOf } from "@nostalgia/protocol/towerDefence";
import type { Entity, Point, Solid } from "./mapFile.ts";
import { GLOW, METAL } from "./ownTextures.ts";
import { box, column, type Frame, frame, moved, solid } from "./solids.ts";

const { steel, dark, copper, red } = METAL;

/** A foot all of them stand on. */
const foot = (f: Frame, wide: number, high: number): Solid => column(f, 8, wide, wide * 0.75, [0, high], dark);

/** A mast wound with copper, and the ball the lightning leaves from. */
function coil(f: Frame): Solid[] {
  const ball = (low: number, high: number, range: readonly [number, number]) =>
    column(f, 10, low, high, range, GLOW.violet);
  return [
    foot(f, 27, 12),
    column(f, 8, 8, 6, [12, 48], steel),
    ...[0, 1, 2, 3].map((i) => column(f, 10, 19 - i * 2, 19 - i * 2, [16 + i * 8, 21 + i * 8], copper)),
    ball(6, 14, [46, 53]),
    ball(14, 14, [53, 60]),
    ball(14, 5, [60, 68]),
  ];
}

/** Two long rails with light between them, held by clamps. */
function rail(f: Frame): Solid[] {
  return [
    foot(f, 24, 10),
    column(f, 8, 11, 11, [10, 20], steel),
    box(f, [-15, 15], [-34, 6], [18, 42], { side: steel, top: dark }),
    box(f, [-11, 11], [-46, -34], [22, 38], dark),
    box(f, [-9, -5], [6, 78], [23, 37], dark),
    box(f, [5, 9], [6, 78], [23, 37], dark),
    box(f, [-4, 4], [6, 74], [28, 32], GLOW.green),
    ...[22, 44, 66].map((out) => box(f, [-12, 12], [out, out + 5], [20, 40], steel)),
  ];
}

/** Two tanks of fuel behind a nozzle with its pilot flame. */
function flamer(f: Frame): Solid[] {
  const tank = (along: number): Solid[] => {
    const at = moved(f, along, -12);
    return [column(at, 8, 11, 11, [8, 44], red), column(at, 8, 11, 4, [44, 52], { side: red, top: steel })];
  };
  const flame: readonly Point[] = [...[-3, 3].flatMap((a) => [-3, 3].map((z): Point => [a, 42, 26 + z])), [0, 54, 28]];
  return [
    foot(f, 23, 8),
    ...tank(-13),
    ...tank(13),
    box(f, [-7, 7], [-4, 30], [19, 33], steel),
    box(f, [-10, 10], [30, 42], [16, 36], dark),
    solid(f, flame, GLOW.warm),
  ];
}

const PIECES: Readonly<Record<string, (f: Frame) => Solid[]>> = { td_coil: coil, td_rail: rail, td_flamer: flamer };
/** How many turrets are the game's own models: those come first in TURRET_KINDS. */
const MODELS = 3;

/** The pieces a map needs, in a row around `at` in its store: each on its own origin, at the middle of its foot. */
export function turretPieces(map: string, [x, y, z]: Point): Entity[] {
  if (rulesOf(map).turrets <= MODELS) return [];
  return Object.entries(PIECES).flatMap(([name, make], i): Entity[] => {
    const at: Point = [x + (i - 1) * 260, y, z];
    return [
      {
        keys: { classname: "func_illusionary", targetname: name, skin: -1, zhlt_noclip: 1 },
        solids: [box(frame(at, 0), [-4, 4], [-4, 4], [-4, 4], "ORIGIN"), ...make(frame(at, 0))],
      },
      // It keeps the light it has here, wherever it is built.
      ...[-90, 90].map((side) => ({
        keys: { classname: "light", origin: `${at[0] + side} ${y - 40} ${z + 110}`, _light: "255 244 232 150" },
      })),
    ];
  });
}
