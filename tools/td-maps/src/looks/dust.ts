// A desert town at noon: sandstone houses with carved trims and wooden bays, a market under coloured cloths, palms.
import { CELL } from "@nostalgia/protocol/towerDefence";
import { type Stretch, stretches, tallOf, yardBacks, yardsOf } from "../drawing.ts";
import { awning, barrel, crate, crates, hangCloth, hangGarland, lamp, palmTree, pot } from "../kit.ts";
import type { Point } from "../mapFile.ts";
import type { Path } from "../pathway.ts";
import {
  block,
  bulk,
  CORNICE,
  crystal,
  enclose,
  type GateSkin,
  ground,
  onPlan,
  portal,
  type Scene,
  signBoard,
} from "../scene.ts";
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

/** Two kinds of house, no more: the owner found a street of five overdone. */
const MASONRY = "-0csSandWall";
const PLASTER = "-0bStucco";
const wallOf = (mark: string) => ("24".includes(mark) ? PLASTER : MASONRY);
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

/** A window with its frame, and shutters where there is room for them. */
function windowAt(scene: Scene, f: Frame, a: number, low: number, roll: Random): void {
  const [half, high] = [22, low + 68];
  const pane = roll.of(["woodedWindow", "woodedWindow", "windowHalf"]);
  const made = [
    ...surround(f, a, half, [low, high], STONE),
    box(f, [a - half, a + half], [0, 4], [low, high], { front: { t: pane, fit: [48, 80] }, side: WOOD }),
  ];
  // Between the lintel and the sill, which reach 4 further than the frame.
  const shutters = [-1, 1].map((side) => {
    const [near, far] = [a + side * (half + 8), a + side * (half + 30)];
    return box(f, [Math.min(near, far), Math.max(near, far)], [0, 2], [low + 1, high - 1], {
      front: { t: "oldDoor", fit: [64, 96] },
      side: WOOD,
    });
  });
  if (roll() < 0.5 && scene.put("a window", [...made, ...shutters])) return;
  scene.put("a window", made);
}

/** A carpet hung out on a rod. */
const rug = (scene: Scene, f: Frame, a: number, paint: Paint) =>
  scene.put("a carpet", [
    box(f, [a - 24, a + 24], [2, 4], [56, 134], paint),
    box(f, [a - 29, a + 29], [0, 5], [134, 138], WOOD),
  ]);

/** A wooden bay built out over the street, on brackets, with a lattice in front. */
function bay(scene: Scene, f: Frame, a: number, low: number): boolean {
  const [half, high] = [38, low + 92];
  const wood = { t: "pi_woodceil", fit: [128, 128] } as const;
  return scene.put("a bay", [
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
    ...[a - half + 6, a + half - 6].map((x) =>
      solid(
        f,
        [x - 3, x + 3].flatMap((p): Point[] => [
          [p, 0, low - 34],
          [p, 0, low - 6],
          [p, 28, low - 6],
        ]),
        WOOD,
      ),
    ),
  ]);
}

/** A door in `room` along the wall: great double ones if they fit, or one with its cover. Gives how wide it is. */
function door(scene: Scene, f: Frame, a: number, roll: Random, room: number, yard: boolean): number {
  const great = [
    box(f, [a - 60, a + 60], [0, 2], [6, 112], { front: { t: "SandWllDoor", fit: [192, 160] }, side: STONE }),
    box(f, [a - 72, a - 60], [0, 9], [0, 116], STONE),
    box(f, [a + 60, a + 72], [0, 9], [0, 116], STONE),
    box(f, [a - 76, a + 76], [0, 13], [116, 130], TRIM),
    box(f, [a - 60, a + 60], [0, 18], [0, 6], STONE),
  ];
  if (roll() < 0.5 && room >= 156 && scene.put("a great door", great)) return 144;
  const made = [
    box(f, [a - 34, a - 26], [0, 2], [8, 92], STONE),
    box(f, [a + 26, a + 34], [0, 2], [8, 92], STONE),
    box(f, [a - 38, a + 38], [0, 10], [92, 102], STONE),
    box(f, [a - 26, a + 26], [0, 4], [8, 92], {
      front: { t: roll.of(["oldDoor", "oakDoor"]), fit: [64, 96] },
      side: WOOD,
    }),
    box(f, [a - 36, a + 36], [0, 20], [0, 8], STONE),
  ];
  const cover = awning(f, [a - 52, a + 52], 146, 42, roll.of(CLOTHS));
  if (!yard && room >= 104 && roll() < 0.65 && scene.put("a door", [...made, ...cover])) return 72;
  return scene.put("a door", made) ? 72 : 0;
}

/**
 * A house front: a plinth, a door or two, windows above, beam ends, a carved trim and a broken line of roof stones. In a
 * `yard` it has no roof stones, as the sky comes down there (roofline), and nothing that reaches out over the stalls.
 */
function front(scene: Scene, s: Stretch, roll: Random, yard = false): void {
  const roof = !yard;
  const f = onWall([...s.start, 0], s.yaw);
  const [length, tall] = [s.length, tallOf(s.mark)];
  const wall = wallOf(s.mark);
  scene.detail.push(box(f, [-4, length + 4], [0, 8], [tall - CORNICE, tall], TRIM));
  if (roof)
    scene.detail.push(
      box(f, [-4, length + 4], [-10, 11], [tall, tall + 6], { side: ROOF, back: "NULL", bottom: "NULL" }),
    );
  // Battlements, on the houses of stone.
  const battled = roof && !"24".includes(s.mark) ? length : 0;
  for (let a = 16; a + 42 < battled; a += 92)
    if (roll() < 0.85)
      scene.detail.push(box(f, [a, a + 42], [-10, 7], [tall + 6, tall + 28], { side: wall, top: ROOF, back: "NULL" }));
  const count = Math.max(1, Math.round(length / 136));
  const room = length / count;
  /** The plinth runs along the wall from door to door. */
  let plinth = 0;
  const plinthTo = (a: number) => {
    if (a > plinth + 1) scene.detail.push(box(f, [plinth, a], [0, 5], [0, 18], STONE));
  };
  for (let i = 0; i < count; i++) {
    const a = (i + 0.5) * room;
    const spot = place(f, [a, 0, 0]);
    if (scene.keep.some(([x, y, far]) => Math.hypot(x - spot[0], y - spot[1]) < far)) continue;
    const upper = tall - 148;
    if (room < 100) {
      if (upper > 60) windowAt(scene, f, a, upper, roll);
      continue;
    }
    const ground = roll();
    if (ground < 0.4) {
      const wide = door(scene, f, a, roll, room, yard);
      if (wide) {
        plinthTo(a - wide / 2);
        plinth = a + wide / 2;
      }
    } else if (ground < 0.55) rug(scene, f, a, roll.of(RUGS));
    else if (ground < 0.75) lamp(scene, f, a, 118, { t: "pi_lantern", fit: [32, 64] });
    if (upper < 150 || (!yard && roll() < 0.3 && bay(scene, f, a, upper - 8))) continue;
    if (room > 170) for (const side of [-46, 46]) windowAt(scene, f, a + side, upper, roll);
    else windowAt(scene, f, a, upper, roll);
  }
  plinthTo(length);
  // Beam ends on the plastered houses, between everything else.
  const beamed = "24".includes(s.mark) ? length : 0;
  for (let a = 30; a < beamed; a += 110)
    scene.put("a beam's end", [box(f, [a - 3.5, a + 3.5], [0, 15], [tall - 46, tall - 39], WOOD)]);
}

/** A low palm with a stone at its foot, in a yard: `middle` is under its leaves. */
function palm(scene: Scene, [x, y]: Point, roll: Random): void {
  const yaw = roll.between(0, 360);
  palmTree(scene, [x, y, 0], "low", yaw);
  const beside = ((yaw + 30) * Math.PI) / 180;
  const stone = frame([x + Math.cos(beside) * 20, y + Math.sin(beside) * 20, -2], roll() * 90);
  scene.put("a rock", [rock(stone, [36, 30, 20], "-0SandRock", roll)]);
}

/** How tall the houses are that close the yards at the map's edge: no one looks over them from a rampart. */
const BACK = "4";
/** The room a stall needs along its yard. */
const STALL = 150;

/** A table of fruit under a cover, and crates against the wall `deep` behind the yard's edge. */
function stall(scene: Scene, f: Frame, a: number, deep: number, roll: Random): void {
  const g = moved(f, a, -62);
  const cover = roll.of(CLOTHS);
  const edge = (o: number, z: number): Point[] =>
    [-60, 60].flatMap((x): Point[] => [
      [x, o, z],
      [x, o, z + 2],
    ]);
  const goods = (
    [
      [-26, "pileOlemons", 48],
      [26, "pileOtomatoes", 64],
    ] as const
  ).map(([x, t, tall]) =>
    solid(
      g,
      [x - 22, x + 22].flatMap((p): Point[] => [
        [p, -8, 34],
        [p, 18, 34],
        [p, -8, 54],
        [p, 18, 42],
      ]),
      { side: "oldWood", top: { t, fit: [80, tall] } },
    ),
  );
  scene.must("a stall", [
    ...[-52, 52].map((x) => box(g, [x - 2, x + 2], [20, 24], [0, 104], WOOD)),
    ...[-52, 52].map((x) => box(g, [x - 2, x + 2], [-34, -30], [0, 132], WOOD)),
    solid(g, [...edge(-38, 132), ...edge(30, 100)], cover),
    box(g, [-60, 60], [29, 31], [90, 102], cover),
    box(g, [-50, 50], [-10, 20], [0, 34], { side: "oldWood", top: "oldWood" }),
    ...goods,
  ]);
  // Behind it, where the yard is deep enough.
  for (let tries = 0; tries < 6; tries++)
    if (scene.put("crates", crates(place(f, [a + roll.between(-40, 10), 44 - deep, 0]), roll, CRATES))) break;
}

/** A well under a little roof, and a pot beside it. */
function well(scene: Scene, f: Frame, a: number): void {
  const g = moved(f, a, -72);
  scene.must("a well", [
    column(g, 8, 40, 38, [0, 34], { side: "sndcblStone", top: "BLACK" }),
    box(g, [-40, -34], [-3, 3], [0, 96], WOOD),
    box(g, [34, 40], [-3, 3], [0, 96], WOOD),
    box(g, [-44, 44], [-2, 2], [88, 94], WOOD),
    slab(
      g,
      [
        [-54, 94],
        [54, 94],
        [0, 122],
      ],
      [-26, 26],
      { side: WOOD, top: { t: "-0clayRoof", scale: 0.4 } },
    ),
    box(g, [-0.7, 0.7], [-0.7, 0.7], [44, 90], WOOD),
  ]);
  scene.put("a pot", pot(place(f, [a - 62, -40, 0]), 13, "clayTile2", "-0AzDirt"));
}

/** The yards behind the way's edge: each is furnished once, from its longest side, with market stalls, a well or a palm. */
function yards(scene: Scene, roll: Random): void {
  const backs = yardBacks(scene.drawing, BACK);
  for (const s of backs) {
    const [[x0, y0], [x1, y1]] = [
      place(frame([...s.start, 0], s.yaw), [0, 0, 0]),
      place(frame([...s.start, 0], s.yaw), [s.length, -CELL, 0]),
    ];
    scene.world.push(
      block([Math.min(x0, x1), Math.min(y0, y1), 0], [Math.max(x0, x1), Math.max(y0, y1), tallOf(BACK)], {
        side: wallOf(BACK),
        top: ROOF,
      }),
    );
  }
  let wells = false;
  for (const { sides, deep } of yardsOf(scene.drawing)) {
    for (const s of sides) {
      const f = frame([...s.start, 0], s.yaw);
      // A low wall marks where players can't go, with a stone post at each end: one where two walls meet.
      scene.detail.push(box(f, [0, s.length], [-14, -2], [0, 26], { side: MASONRY, top: ROOF }));
      for (const a of [8, s.length - 8])
        scene.put("a post", [box(f, [a - 8, a + 8], [-16, 0], [0, 38], { side: STONE, top: ROOF })]);
    }
    const [s] = sides;
    if (!s) continue;
    const f = frame([...s.start, 0], s.yaw);
    const stalls = s.length > 3 * CELL ? Math.floor((s.length - 40) / STALL) : 0;
    const roomy = deep > 2;
    if (roomy && stalls < 2 && s.length !== 4 * CELL) {
      // A palm's leaves need all of a deep yard, or what a stall leaves of a long one.
      if (stalls) stall(scene, f, 72, deep * CELL, roll);
      palm(scene, place(f, [stalls ? s.length - 88 : s.length / 2, (-deep * CELL) / 2, 0]), roll);
    } else if (!stalls || (stalls < 2 && wells)) well(scene, f, s.length / 2);
    else
      for (let each = 0; each < stalls; each++) stall(scene, f, ((each + 0.5) * s.length) / stalls, deep * CELL, roll);
    if (stalls < 2) wells = !wells;
  }
  // The walls around them last: they have what room is left.
  for (const s of [...stretches(scene.drawing, /[1-9]/, /,/), ...backs]) front(scene, s, roll, true);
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
    [-2.5, 17],
    [plan.cols + 2.5, 13],
    [30, -3],
  ] as const)
    palmTree(scene, at(col, row), "high", roll.between(0, 360));
}

/** Cloths and pennants over the lanes, from wall to wall: 8 squares south of their square, or east of it. */
function overhead(scene: Scene, roll: Random): void {
  const from = (col: number, row: number, yaw: number) => frame(onPlan(scene.drawing, col, row), yaw);
  for (const [col, row] of [
    [7.8, 3],
    [10.2, 3],
    [20.7, 15],
    [22.25, 15],
    [11.8, 27],
    [13.4, 27],
  ] as const) {
    const hang = [roll.between(236, 250), roll.between(22, 36)] as const;
    hangCloth(scene, from(col, row, 270), 8 * CELL, 84, hang, roll.of(CLOTHS), WOOD);
  }
  for (const [col, row, yaw] of [
    [19.5, 3, 270],
    [25, 3, 270],
    [26.4, 15, 270],
    [27, 13.5, 0],
    [3, 25.5, 0],
    [20.5, 27, 270],
    [31, 27, 270],
  ] as const)
    hangGarland(scene, from(col, row, yaw), 8 * CELL, [250, 34], ["redRug", "blueRug", "~TD_WARM"], "flags", WOOD);
}

/** An old paved road from the portal to the crystal, through the middle of every street. */
const PATH: Path = {
  route: [
    [3, 7],
    [31, 7],
    [31, 19],
    [7, 19],
    [7, 31],
    [35, 31],
  ],
  street: 8,
  road: { t: "SandRoad", size: 256, scale: 1.25 },
};

const GATE: GateSkin = { stone: "-2SandRock", wall: PLASTER, inside: "BLACK", tall: 384 };

export const dust: Look = {
  wads: ["cs_dust.wad", "itsitaly.wad", "de_aztec.wad", "de_piranesi.wad", "cs_cbble.wad", "halflife.wad"],
  sky: "des",
  sun: { light: "255 234 196 230", yaw: 235, pitch: -58, sky: "176 196 222 190" },
  bases: {
    low: { top: "SandCCrete", bottom: "SandCCrete", side: "sndcblStone" },
    middle: { top: "SandCCrete", bottom: "SandCCrete", side: "-0sandyBrick" },
    rampart: { top: "SandCCrete", bottom: "SandCCrete", side: "-0csSandWall" },
    store: "SandCCrete",
    puddle: "SAND",
  },
  dress(scene, roll) {
    const { plan } = scene.drawing;
    ground(scene, { way: "-0Sand", path: PATH, yard: "-0Sand", land: { t: "-0Sand", scale: 2 } });
    bulk(scene, (mark) => ({ side: wallOf(mark), top: ROOF, bottom: WOOD }), { side: MASONRY, top: ROOF });
    const from = frame(onPlan(scene.drawing, 3, 7), 0);
    const to = frame(onPlan(scene.drawing, plan.cols - 3, 31), 180);
    scene.keep.push([from.at[0], from.at[1], 260], [to.at[0], to.at[1], 260]);
    // One sign at the end of the creatures' first street, one across from where players start.
    signBoard(scene, onWall(onPlan(scene.drawing, plan.cols - 3, 9), 180), 180, -96, 196, [160, 80], WOOD);
    signBoard(scene, onWall(onPlan(scene.drawing, 12, 15), 270), 270, 128, 210, [192, 96], WOOD);
    portal(scene, from, GATE);
    crystal(scene, to, { ...GATE, stone: "AzTrim", inside: MASONRY }, { side: "AzStatA", top: STONE });
    overhead(scene, roll);
    // By the walls, where no turret's square is taken: pots and barrels in the corners.
    for (const [col, row] of [
      [3.35, 3.35],
      [34.6, 10.6],
      [3.35, 21.6],
      [34.6, 15.4],
      [3.4, 34.6],
    ] as const)
      scene.must("a barrel", barrel(onPlan(scene.drawing, col, row), "wBarrelSide", "wBarrelTop"));
    scene.must("a crate", [crate(onPlan(scene.drawing, 34.55, 3.5), 8, 44, "SandCrtSmSd", "SandCrtSmTp")]);
    for (const s of stretches(scene.drawing, /[1-9]/, /[.P-]/)) front(scene, s, roll);
    yards(scene, roll);
    horizon(scene, roll);
    enclose(scene);
  },
};
