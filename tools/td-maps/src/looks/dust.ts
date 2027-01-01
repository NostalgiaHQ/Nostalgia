// A desert town at noon: sandstone houses with carved trims and wooden bays, a market under coloured cloths, palms.
import { CELL } from "@nostalgia/protocol/towerDefence";
import { type Stretch, stretches, tallOf } from "../drawing.ts";
import { awning, barrel, cloth, crate, crates, garland, lamp, palmTree, pot } from "../kit.ts";
import type { Point } from "../mapFile.ts";
import { bulk, crystal, enclose, type GateSkin, ground, onPlan, portal, type Scene, signBoard } from "../scene.ts";
import {
  box,
  column,
  dome,
  type Frame,
  frame,
  moved,
  onWall,
  type Paint,
  place,
  type Random,
  rock,
  slab,
  solid,
} from "../solids.ts";
import type { Look } from "./look.ts";

const WALL: Record<string, Paint> = {
  "1": "-0csSandWall",
  "2": "-0bStucco",
  "3": "-0csSandWall",
  "4": "-0wlStucco",
  "5": "-0sandyBrick",
  "6": "-0csSandWall",
};
const ROOF = "SandCCrete";
const TRIM: Paint = "SandTrim";
const WOOD = "oldWood";
const STONE = "SandCCrete";
const RUGS: readonly Paint[] = [
  { t: "redHangingRug", fit: [32, 64] },
  { t: "magHangingRug", fit: [48, 64] },
  { t: "blueHangingRug", fit: [64, 64] },
];
const CLOTHS: readonly Paint[] = ["redRug", "blueRug", "SandCCrete", "magHangingRug"];
const CRATES = [
  ["SandCrtLrgSd", "SandCrtLrgTp", 60],
  ["SandCrtSmSd", "SandCrtSmTp", 40],
  ["64crate0", "64crateTop", 44],
] as const;

/** A frame around an opening in the wall: a flat stone border, a lintel and a sill. */
function surround(f: Frame, a: number, half: number, [low, high]: readonly [number, number], stone: Paint) {
  return [
    box(f, [a - half - 8, a + half + 8], [0, 2], [low, high], stone),
    box(f, [a - half - 12, a + half + 12], [0, 10], [high, high + 10], stone),
    box(f, [a - half - 12, a + half + 12], [0, 12], [low - 8, low], stone),
  ];
}

function windowAt(scene: Scene, f: Frame, a: number, low: number, roll: Random): void {
  const [half, high] = [22, low + 68];
  scene.detail.push(...surround(f, a, half, [low, high], STONE));
  const pane = roll.of(["woodedWindow", "woodedWindow", "windowHalf"]);
  scene.detail.push(
    box(f, [a - half, a + half], [0, 4], [low, high], { front: { t: pane, fit: [48, 80] }, side: WOOD }),
  );
  if (roll() < 0.5)
    for (const side of [-1, 1]) {
      const [near, far] = [a + side * (half + 9), a + side * (half + 31)];
      scene.detail.push(
        box(f, [Math.min(near, far), Math.max(near, far)], [0, 2], [low + 2, high - 2], {
          front: { t: "oldDoor", fit: [64, 96] },
          side: WOOD,
        }),
      );
    }
  else if (roll() < 0.4) scene.detail.push(box(f, [a - 17, a + 17], [12, 14], [low - 56, low - 4], roll.of(RUGS)));
}

/** A wooden bay built out over the street, on brackets, with a lattice in front. */
function bay(scene: Scene, f: Frame, a: number, low: number): void {
  const [half, high] = [38, low + 92];
  const wood = { t: "pi_woodceil", fit: [128, 128] } as const;
  scene.detail.push(
    box(f, [a - half, a + half], [0, 30], [low, high], { front: wood, side: wood, bottom: WOOD }),
    box(f, [a - half - 4, a + half + 4], [0, 34], [low - 6, low], WOOD),
    box(f, [a - half - 4, a + half + 4], [0, 34], [high, high + 5], WOOD),
    slab(
      f,
      [
        [a - half - 6, high + 5],
        [a + half + 6, high + 5],
        [a + half - 14, high + 22],
        [a - half + 14, high + 22],
      ],
      [0, 26],
      { side: WOOD, top: WOOD },
    ),
  );
  for (const x of [a - half + 6, a + half - 6])
    scene.detail.push(
      solid(
        f,
        [x - 3, x + 3].flatMap((p): Point[] => [
          [p, 0, low - 34],
          [p, 0, low - 6],
          [p, 28, low - 6],
        ]),
        WOOD,
      ),
    );
}

function door(scene: Scene, f: Frame, a: number, roll: Random): void {
  if (roll() < 0.5) {
    // The town's great double doors.
    scene.detail.push(
      box(f, [a - 60, a + 60], [0, 2], [6, 112], { front: { t: "SandWllDoor", fit: [192, 160] }, side: STONE }),
      box(f, [a - 72, a - 60], [0, 9], [0, 116], STONE),
      box(f, [a + 60, a + 72], [0, 9], [0, 116], STONE),
      box(f, [a - 76, a + 76], [0, 13], [116, 130], TRIM),
      box(f, [a - 70, a + 70], [0, 18], [0, 6], STONE),
    );
    return;
  }
  scene.detail.push(
    ...surround(f, a, 26, [8, 92], STONE),
    box(f, [a - 26, a + 26], [0, 4], [8, 92], {
      front: { t: roll.of(["oldDoor", "oakDoor"]), fit: [64, 96] },
      side: WOOD,
    }),
    box(f, [a - 36, a + 36], [0, 20], [0, 8], STONE),
  );
  if (roll() < 0.65) scene.detail.push(...awning(f, [a - 52, a + 52], 146, 42, roll.of(CLOTHS)));
}

/** A house front: a plinth, a door or two, windows above, beam ends, a carved trim and a broken line of roof stones. */
function front(scene: Scene, s: Stretch, roll: Random, roof = true): void {
  const f = onWall([...s.start, 0], s.yaw);
  const [length, tall] = [s.length, tallOf(s.mark)];
  const wall = WALL[s.mark] ?? "-0csSandWall";
  scene.detail.push(
    box(f, [0, length], [0, 5], [0, 18], STONE),
    box(f, [-4, length + 4], [0, 8], [tall - 24, tall], TRIM),
  );
  if (roof)
    scene.detail.push(
      box(f, [-4, length + 4], [-10, 11], [tall, tall + 6], { side: ROOF, back: "NULL", bottom: "NULL" }),
    );
  // Beam ends, on the plastered houses.
  const beamed = "24".includes(s.mark) ? length : 0;
  for (let a = 30; a < beamed; a += 110)
    scene.detail.push(box(f, [a - 3.5, a + 3.5], [0, 15], [tall - 46, tall - 39], WOOD));
  // Battlements, on the houses of stone and brick.
  const battled = roof && !"24".includes(s.mark) ? length : 0;
  for (let a = 16; a + 42 < battled; a += 92)
    if (roll() < 0.85)
      scene.detail.push(box(f, [a, a + 42], [-10, 7], [tall + 6, tall + 28], { side: wall, top: ROOF, back: "NULL" }));
  const count = Math.max(1, Math.round(length / 136));
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) * length) / count;
    const spot = place(f, [a, 0, 0]);
    if (scene.keep.some(([x, y, far]) => Math.hypot(x - spot[0], y - spot[1]) < far)) continue;
    const narrow = length / count < 100;
    const upper = tall - 148;
    const ground = roll();
    if (narrow) {
      if (upper > 60) windowAt(scene, f, a, upper, roll);
      continue;
    }
    if (ground < 0.4) door(scene, f, a, roll);
    else if (ground < 0.55) scene.detail.push(box(f, [a - 24, a + 24], [3, 5], [56, 136], roll.of(RUGS)));
    else if (ground < 0.75) lamp(scene, f, a, 118, { t: "pi_lantern", fit: [32, 64] });
    if (upper < 150) continue;
    if (roll() < 0.3) bay(scene, f, a, upper - 8);
    else if (length / count > 170) for (const side of [-42, 42]) windowAt(scene, f, a + side, upper, roll);
    else windowAt(scene, f, a, upper, roll);
  }
}

function palm(scene: Scene, [x, y]: Point, roll: Random): void {
  palmTree(scene, [x, y, 0], "low", roll.between(0, 360));
  scene.detail.push(
    rock(
      frame([x + roll.between(-30, 30), y + roll.between(-30, 30), -2], roll() * 90),
      [44, 36, 22],
      "-0SandRock",
      roll,
    ),
  );
}

/** A yard behind the way's edge, by its size: a market stall, or palms and pots around a well. */
function yards(scene: Scene, roll: Random): void {
  // The sky comes down right onto these roofs (roofline), so nothing stands on them.
  for (const s of stretches(scene.drawing, /[1-9]/, /,/)) front(scene, s, roll, false);
  for (const [i, s] of stretches(scene.drawing, /,/, /[.P-]/).entries()) {
    const f = frame([...s.start, 0], s.yaw);
    // A low wall marks where players can't go.
    scene.detail.push(box(f, [0, s.length], [-14, -2], [0, 26], { side: "-0sandyBrick", top: ROOF }));
    for (const a of [6, s.length - 6])
      scene.detail.push(box(f, [a - 8, a + 8], [-18, 2], [0, 38], { side: STONE, top: ROOF }));
    if (i % 2) {
      const middle = s.length / 2;
      for (const a of [40, s.length - 40]) palm(scene, place(f, [a, -74, 0]), roll);
      const well = moved(f, middle, -76);
      scene.detail.push(
        column(well, 8, 40, 38, [0, 34], { side: "sndcblStone", top: "BLACK" }),
        box(well, [-40, -34], [-3, 3], [0, 96], WOOD),
        box(well, [34, 40], [-3, 3], [0, 96], WOOD),
        box(well, [-44, 44], [-2, 2], [88, 94], WOOD),
        slab(
          well,
          [
            [-54, 94],
            [54, 94],
            [0, 122],
          ],
          [-26, 26],
          { side: WOOD, top: { t: "-0clayRoof", scale: 0.4 } },
        ),
        box(well, [-0.7, 0.7], [-0.7, 0.7], [44, 90], WOOD),
      );
      scene.detail.push(...pot(place(f, [26, -30, 0]), 13, "clayTile2", "-0AzDirt"));
      continue;
    }
    // Stalls: a table of fruit under a striped cover, with crates behind.
    for (let a = 64; a + 50 < s.length; a += 150) {
      const g = moved(f, a, -62);
      const cover = roll.of(CLOTHS);
      for (const x of [-52, 52]) scene.detail.push(box(g, [x - 2, x + 2], [20, 24], [0, 104], WOOD));
      for (const x of [-52, 52]) scene.detail.push(box(g, [x - 2, x + 2], [-34, -30], [0, 132], WOOD));
      const edge = (o: number, z: number): Point[] =>
        [-60, 60].flatMap((x): Point[] => [
          [x, o, z],
          [x, o, z + 2],
        ]);
      scene.detail.push(
        solid(g, [...edge(-38, 132), ...edge(30, 100)], cover),
        box(g, [-60, 60], [29, 31], [90, 102], cover),
      );
      scene.detail.push(box(g, [-50, 50], [-10, 20], [0, 34], { side: "oldWood", top: "oldWood" }));
      for (const [x, goods] of [
        [-26, "pileOlemons"],
        [26, "pileOtomatoes"],
      ] as const)
        scene.detail.push(
          solid(
            g,
            [x - 22, x + 22].flatMap((p): Point[] => [
              [p, -8, 34],
              [p, 18, 34],
              [p, -8, 54],
              [p, 18, 42],
            ]),
            { side: "oldWood", top: { t: goods, fit: goods === "pileOlemons" ? [80, 48] : [80, 64] } },
          ),
        );
      scene.detail.push(...crates(place(g, [roll.between(-10, 10), -66, 0]), roll, CRATES));
    }
  }
}

/** What stands beyond the town's edge, seen over its roofs: a mosque with its tower, a domed hall, more palms, cliffs. */
function horizon(scene: Scene, roll: Random): void {
  const { plan } = scene.drawing;
  const at = (col: number, row: number) => onPlan(scene.drawing, col, row);
  const tower = frame(at(plan.cols + 3.2, 5), 45);
  const white: Paint = "-0wlStucco";
  scene.detail.push(
    box(tower, [-70, 70], [-70, 70], [0, 420], "-0csSandWall"),
    box(tower, [-82, 82], [-82, 82], [420, 440], TRIM),
    column(tower, 8, 58, 50, [440, 700], white),
    column(tower, 8, 76, 76, [700, 712], STONE),
    column(tower, 8, 40, 38, [712, 790], white),
    ...dome(moved(tower, 0, 0, 790), 46, 64, "~TD_WARM", 8),
    column(tower, 6, 3, 1, [850, 900], "~TD_WARM"),
  );
  const hall = frame(at(16, -4.6), 270);
  scene.detail.push(
    box(hall, [-260, 260], [-150, 150], [0, 430], "-0csSandWall"),
    box(hall, [-270, 270], [-160, 160], [430, 450], TRIM),
    column(hall, 12, 150, 150, [450, 510], white),
    ...dome(moved(hall, 0, 0, 510), 150, 150, "AzTrim", 12, 4),
    column(hall, 6, 5, 1, [655, 720], "~TD_WARM"),
  );
  for (const a of [-225, 225]) scene.detail.push(...dome(moved(hall, a, 100, 450), 44, 48, white, 8));
  for (const [col, row] of [
    [-1.5, 13],
    [plan.cols + 1.5, 12],
    [plan.cols + 1.4, 24],
    [8, -1.4],
    [30, -1.6],
    [21, plan.rows + 1.6],
  ] as const)
    palmTree(scene, at(col, row), "high", roll.between(0, 360));
}

/** Cloths and pennants over the three lanes, from wall to wall. */
function overhead(scene: Scene, roll: Random): void {
  const south = (col: number, row: number) => frame(onPlan(scene.drawing, col, row), 270);
  for (const [col, row] of [
    [7, 3],
    [8.6, 3],
    [10.2, 3],
    [22, 15],
    [23.7, 15],
    [13, 27],
    [14.7, 27],
    [16.4, 27],
  ] as const)
    scene.detail.push(
      ...cloth(south(col, row), 8 * CELL, 84, [roll.between(226, 250), roll.between(22, 40)], roll.of(CLOTHS)),
    );
  for (const [col, row] of [
    [18, 3],
    [26, 3],
    [9, 15],
    [31, 15],
    [24, 27],
    [29, 27],
  ] as const)
    scene.detail.push(...garland(south(col, row), 8 * CELL, [250, 34], ["redRug", "blueRug", "~TD_WARM"], "flags"));
}

const GATE: GateSkin = { stone: "-2SandRock", wall: "-0csSandWall", inside: "BLACK", tall: 384 };

export const dust: Look = {
  wads: ["cs_dust.wad", "itsitaly.wad", "de_aztec.wad", "de_piranesi.wad", "cs_cbble.wad", "halflife.wad"],
  sky: "des",
  sun: { light: "255 234 196 230", yaw: 235, pitch: -58, sky: "176 196 222 190" },
  bases: {
    low: { top: "SandCCrete", bottom: "SandCCrete", side: "sndcblStone" },
    middle: { top: "SandCCrete", bottom: "SandCCrete", side: "-0sandyBrick" },
    rampart: { top: "SandCCrete", bottom: "SandCCrete", side: "-0csSandWall" },
    store: "SandCCrete",
  },
  dress(scene, roll) {
    const { plan } = scene.drawing;
    ground(scene, { way: "SandRoad", edge: "-0Sand", yard: "-0Sand", land: { t: "-0Sand", scale: 2 } });
    bulk(scene, (mark) => ({ side: WALL[mark] ?? "-0csSandWall", top: ROOF, bottom: WOOD }), {
      side: "sndcblStone",
      top: ROOF,
    });
    const from = frame(onPlan(scene.drawing, 3, 7), 0);
    const to = frame(onPlan(scene.drawing, plan.cols - 3, 31), 180);
    scene.keep.push([from.at[0], from.at[1], 260], [to.at[0], to.at[1], 260]);
    // One sign at the end of the creatures' first street, one across from where players start.
    signBoard(scene, onWall(onPlan(scene.drawing, plan.cols - 3, 9), 180), 180, -96, 196, [160, 80], WOOD);
    signBoard(scene, onWall(onPlan(scene.drawing, 16, 15), 270), 270, 128, 154, [192, 96], WOOD);
    portal(scene, from, GATE);
    crystal(scene, to, { ...GATE, stone: "AzTrim", inside: "-0csSandWall" }, { side: "AzStatA", top: STONE });
    for (const s of stretches(scene.drawing, /[1-9]/, /[.P-]/)) front(scene, s, roll);
    yards(scene, roll);
    overhead(scene, roll);
    horizon(scene, roll);
    // By the walls, where no turret's square is taken: pots and barrels in the corners.
    for (const [col, row] of [
      [3.35, 3.35],
      [34.6, 10.6],
      [3.35, 21.6],
      [34.6, 15.4],
      [3.4, 34.6],
    ] as const)
      scene.detail.push(...barrel(onPlan(scene.drawing, col, row), "wBarrelSide", "wBarrelTop"));
    scene.detail.push(crate(onPlan(scene.drawing, 34.55, 3.5), 8, 44, "SandCrtSmSd", "SandCrtSmTp"));
    enclose(scene);
  },
};
