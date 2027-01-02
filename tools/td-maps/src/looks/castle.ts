// An old castle, all of it indoors: from a gate in the great hall through the library, down a broad stair into the wine
// cellar, past the armoury and into the chapel, where the crystal stands. Pale stone everywhere but in the library, which is
// panelled. Rooms meet at broad arches, so that none draws the next one's far end.
import { CELL, type Cell, cellsOf, heightOf, isFloor, isRamp, markAt } from "@nostalgia/protocol/towerDefence";
import { lintelOf, sillOf } from "../arena.ts";
import { drawnAt } from "../drawing.ts";
import type { Point, Solid } from "../mapFile.ts";
import { BANNER, GLASS, GLOW, RUNNER } from "../ownTextures.ts";
import { type Path, pathway } from "../pathway.ts";
import { cover, crystal, type GateSkin, onPlan, portal, ramps, type Scene, signBoard } from "../scene.ts";
import {
  arch,
  box,
  column,
  type Frame,
  frame,
  moved,
  onWall,
  type Paint,
  type Paints,
  place,
  type Random,
  slab,
  solid,
} from "../solids.ts";
import type { Look } from "./look.ts";

/** Fine stone in the hall and the chapel, rough stone everywhere else. */
const FINE = "pi_bigbrk";
const WALL = "cxbrckc";
const STONE = "pi_steptop1";
const TRIM = "pi_corbel";
const WOOD = "cxwoodm";
const IRON = "DRKMTLT_BORD10";
const PANEL: Paint = { t: "cxwllf", fit: [256, 256] };
const TAPESTRIES = ["cxtapa", "cxtapb", "cxtapc"] as const;
const WARM = "255 190 110";

/** How high the two storeys' floors are, and the solid stone over every ceiling. */
const [UPPER, LOWER, TOP] = [128, 0, 640];
/** How thick an arch between two rooms is: with its pillars' feet one square. */
const THRESHOLD = 52;
/** A bay, from one rib of the ceiling to the next, in squares. */
const BAY = 4;

type Room = {
  name: string;
  holds: (cell: Cell) => boolean;
  floor: number;
  high: number;
  wall: Paint;
  ceiling: Paint;
  paving: Paint;
};
const between = (value: number, low: number, high: number) => value >= low && value <= high;
/** The rooms; a square belongs to the first that holds it. `high` is from the room's own floor. */
const HALL: Room = {
  name: "hall",
  holds: ([, row]) => row <= 10,
  floor: UPPER,
  high: 448,
  wall: FINE,
  ceiling: "pi_woodceil",
  paving: "cxmarblee",
};
const LIBRARY: Room = {
  name: "library",
  holds: ([col, row]) => col >= 27 && row <= 27,
  floor: UPPER,
  high: 384,
  wall: WALL,
  ceiling: "pi_woodceil",
  paving: "cxwoodd",
};
const CHAPEL: Room = {
  name: "chapel",
  holds: ([, row]) => between(row, 13, 22),
  floor: LOWER,
  high: 384,
  wall: FINE,
  ceiling: FINE,
  paving: "cxmarblee",
};
const CELLAR: Room = {
  name: "cellar",
  holds: () => true,
  floor: LOWER,
  high: 320,
  wall: WALL,
  ceiling: WALL,
  paving: "CastFlt",
};
const ROOMS = [HALL, LIBRARY, CHAPEL, CELLAR];
const roomOf = (cell: Cell): Room => ROOMS.find((room) => room.holds(cell))!;
/** Niches in the walls hold what would stand in the way: the great kegs' vault is three squares deep, the others one. */
const NICHE = 160;
const nicheHigh = ([col, row]: Cell) => (between(row, 26, 28) && between(col, 15, 22) ? 224 : NICHE);

/** A window: the middle of its foot on the wall, `deep` walls behind it, and how high it begins and ends. */
type Window = { f: Frame; cells: readonly Cell[] };
const PANE = { wide: 2 * CELL, low: 112, spring: 288, high: 352, deep: 44 } as const;

/** What no player gets into: the squares of a vault, and the windows. */
function windows(scene: Scene): Window[] {
  const { drawing } = scene;
  const north = (col: number): Window => ({
    f: onWall(onPlan(drawing, col, 3, UPPER), 270),
    cells: [0, 1, 2].flatMap((row) => [col - 1, col].map((each): Cell => [each, row])),
  });
  const east = (row: number): Window => ({
    f: onWall(onPlan(drawing, 35, row, UPPER), 180),
    cells: [35, 36, 37].flatMap((col) => [row - 1, row].map((each): Cell => [col, each])),
  });
  return [...[9, 13, 17, 21, 25, 31].map(north), east(17)];
}

/** Walls up to the stone over the ceilings, the ceilings, the floors, and the windows through the outer walls. */
function building(scene: Scene, open: readonly Window[]): void {
  const { drawing } = scene;
  const { plan } = drawing;
  const mark = (cell: Cell) => drawnAt(drawing, cell);
  const glazed = new Set(open.flatMap(({ cells }) => cells.map((cell) => cell.join())));
  const solidWall = (cell: Cell) => /[1-9]/.test(mark(cell)) && !glazed.has(cell.join());
  // A wall is as its room is: fine stone down to half way between the hall and the cellar.
  const fine = (cell: Cell) => cell[1] <= 22 && !(cell[0] >= 26 && cell[1] >= 12);
  for (const [stone, kind] of [
    [FINE, true],
    [WALL, false],
  ] as const)
    scene.world.push(...cover(scene, (cell) => solidWall(cell) && fine(cell) === kind, -16, TOP, stone));
  const paths = PATHS.map(({ path, beside }) => pathway(drawing, path, beside));
  for (const { solids } of paths) scene.world.push(...solids);
  const laid = (cell: Cell) => paths.some(({ covers }) => covers(cell));
  for (const room of ROOMS) {
    const mine = (cell: Cell) => roomOf(cell) === room;
    const flat = (cell: Cell) => (isFloor(plan, cell) && !isRamp(plan, cell)) || ",H".includes(mark(cell));
    for (const level of [LOWER, UPPER])
      scene.world.push(
        ...cover(
          scene,
          (cell) => mine(cell) && flat(cell) && !laid(cell) && heightOf(plan, cell) === level,
          -16,
          level,
          room.paving,
        ),
      );
    // Pictures from above need to see in.
    if (!scene.roofs)
      scene.world.push(
        ...cover(
          scene,
          (cell) => mine(cell) && isFloor(plan, cell) && markAt(plan, cell) !== "S",
          room.floor + room.high,
          TOP,
          { side: room.wall, bottom: room.ceiling },
        ),
      );
  }
  for (const level of [LOWER, UPPER])
    for (const high of [NICHE, 224])
      for (const stone of [FINE, WALL]) {
        const niche = (cell: Cell) =>
          mark(cell) === "," &&
          heightOf(plan, cell) === level &&
          nicheHigh(cell) === high &&
          (fine(cell) ? FINE : WALL) === stone;
        scene.world.push(
          ...cover(scene, niche, level + high, TOP, stone),
          ...cover(scene, niche, level, level + high, "CLIP"),
        );
      }
  // The secret way, whose shaft is as tall as both its halves.
  const shafts = new Map(
    cellsOf(plan, "w").map((cell) => {
      const [sill, lintel] = [sillOf(plan, cell), lintelOf(plan, cell)];
      return [`${sill} ${lintel}`, [sill, lintel] as const];
    }),
  );
  for (const [sill, lintel] of shafts.values()) {
    const way = (cell: Cell) => mark(cell) === "w" && sillOf(plan, cell) === sill && lintelOf(plan, cell) === lintel;
    scene.world.push(
      ...cover(scene, way, -16, sill, { side: FINE, top: STONE }),
      ...cover(scene, way, lintel, TOP, { side: FINE, bottom: STONE }),
    );
  }
  ramps(scene, STONE, TRIM);
  for (const { f, cells } of open) glazing(scene, f, fine(cells[0]!) ? FINE : WALL);
}

/** A tall window with a round head: stone around it, leaded panes, and the sky behind them. */
function glazing(scene: Scene, f: Frame, wall: Paint): void {
  const { wide, low, spring, high, deep } = PANE;
  const half = wide / 2;
  const back = -3 * CELL;
  const foot = -f.at[2] - 16;
  scene.world.push(
    box(f, [-half, half], [back, 0], [foot, low], { side: wall, top: STONE }),
    box(f, [-half, half], [back, 0], [high, TOP - f.at[2]], { side: wall, bottom: STONE }),
    box(f, [-half, half], [back, -deep], [low, high], "SKY"),
    box(f, [-half, half], [-deep, 0], [low, high], "CLIP"),
  );
  const { stones, corners } = arch(
    f,
    { width: wide, spring, thick: 14, top: high, out: [0, 9], wall: [-deep, 0] },
    STONE,
    wall,
    6,
  );
  // Its feet would go down to the floor.
  scene.detail.push(...stones.slice(0, 6));
  scene.world.push(...corners);
  scene.must("a window", [
    box(f, [-half - 14, -half], [0, 9], [low, spring], STONE),
    box(f, [half, half + 14], [0, 9], [low, spring], STONE),
    box(f, [-half - 22, half + 22], [0, 16], [low - 14, low], STONE),
  ]);
  for (const side of [-1, 1]) {
    const [a0, a1] = [Math.min(0, side * half), Math.max(0, side * half)];
    scene.masked.push(
      box(f, [a0, a1], [-deep + 8, -deep + 8.5], [low, high], {
        front: { t: "{pi_window", fit: [64, 256] },
        side: "NULL",
        back: "NULL",
        top: "NULL",
        bottom: "NULL",
      }),
    );
  }
}

/**
 * A flat arch right across a room, from a corbel on one wall to one on the other: `f` is the middle of its foot, its front
 * facing along the room. What is over it is filled up to the ceiling.
 */
function rib(
  scene: Scene,
  f: Frame,
  {
    spring,
    high,
    thick,
    rise = 24,
    paint = STONE,
  }: { spring: number; high: number; thick: number; rise?: number; paint?: Paints },
): void {
  const half = 4 * CELL;
  const parts = 8;
  const at = (i: number): readonly [number, number] => {
    const angle = Math.PI * (1 - i / parts);
    return [Math.cos(angle) * half, spring + Math.sin(angle) * (high - rise - spring)];
  };
  const stones = Array.from({ length: parts }, (_, i) => {
    const [a, b] = [at(i), at(i + 1)];
    return slab(f, [a, b, [b[0], high], [a[0], high]], [-thick / 2, thick / 2], paint);
  });
  const wide = thick / 2 + 4;
  const corbels = [-1, 1].flatMap((side) => {
    const reach = (by: number) =>
      [Math.min(side * half, side * (half - by)), Math.max(side * half, side * (half - by))] as const;
    return [
      box(f, reach(22), [-wide, wide], [spring - 12, spring], STONE),
      box(f, reach(14), [-wide + 4, wide - 4], [spring - 30, spring - 12], STONE),
      box(f, reach(7), [-wide + 8, wide - 8], [spring - 46, spring - 30], STONE),
    ];
  });
  // Only what hangs on the walls is in anyone's way.
  scene.must("a corbel", corbels);
  scene.detail.push(...stones);
}

/** The thick arch between two rooms, on two flat pillars. */
function passage(scene: Scene, f: Frame, high: number, deep: number): void {
  const half = 4 * CELL;
  const spring = high - 140;
  rib(scene, f, { spring, high, thick: deep, rise: 30 });
  for (const side of [-1, 1]) {
    const reach = (by: number) =>
      [Math.min(side * half, side * (half - by)), Math.max(side * half, side * (half - by))] as const;
    scene.must("a pillar", [
      box(f, reach(20), [-deep / 2 - 6, deep / 2 + 6], [0, 24], STONE),
      box(f, reach(14), [-deep / 2, deep / 2], [24, spring - 46], WALL),
    ]);
  }
}

/** An iron ring of candles on a chain from the ceiling. */
function chandelier(scene: Scene, at: Point, hang: number, size = 54): void {
  const f = frame(at, 0);
  const low = -hang;
  const count = 8;
  scene.must("a chandelier", [
    column(f, 4, 1.6, 1.6, [low + 10, 0], IRON),
    box(f, [-size, size], [-3, 3], [low, low + 5], IRON),
    box(f, [-3, 3], [-size, size], [low, low + 5], IRON),
    ...Array.from({ length: count }, (_, i) => {
      const spot = place(frame([0, 0, 0], (360 / count) * i), [0, size, 0]);
      const next = place(frame([0, 0, 0], (360 / count) * (i + 1)), [0, size, 0]);
      const inner = (point: Point): Point => [point[0] * 0.9, point[1] * 0.9, 0];
      const corners = [spot, next, inner(spot), inner(next)];
      // The frame's `along` is north and its `out` east.
      return solid(
        f,
        corners.flatMap(([x, y]): Point[] => [
          [y, x, low - 1],
          [y, x, low + 7],
        ]),
        IRON,
      );
    }),
    ...Array.from({ length: count }, (_, i) => {
      const [x, y] = place(frame([0, 0, 0], (360 / count) * i), [0, size * 0.95, 0]);
      return box(f, [y - 2.5, y + 2.5], [x - 2.5, x + 2.5], [low + 7, low + 20], GLOW.warm);
    }),
  ]);
  scene.light(place(f, [0, 0, low - 26]), `${WARM} 330`);
}

/** A torch in an iron ring on the wall, with its flame. */
function torch(scene: Scene, f: Frame, a: number, z: number, bright = 150): void {
  const hung = scene.put("a torch", [
    box(f, [a - 5, a + 5], [0, 4], [z - 14, z + 2], IRON),
    solid(
      f,
      [
        [-2.5, 5, -18],
        [2.5, 5, -18],
        [-2.5, 9, -18],
        [2.5, 9, -18],
        [-5, 14, 12],
        [5, 14, 12],
        [-5, 23, 12],
        [5, 23, 12],
      ].map(([x = 0, o = 0, up = 0]): Point => [a + x, o, z + up]),
      { side: WOOD, top: GLOW.warm },
    ),
  ]);
  if (!hung) return;
  const at = place(f, [a, 19, z + 30]);
  scene.sprite("sprites/fire.spr", at, { scale: 0.3, framerate: 15 });
  scene.light(place(f, [a, 34, z + 24]), `255 160 80 ${bright}`);
}

/** A woven picture on a rod. */
function tapestry(scene: Scene, f: Frame, a: number, z: number, size: number, picture: string): void {
  const half = size / 2;
  scene.put("a tapestry", [
    box(f, [a - half - 10, a + half + 10], [2, 7], [z + half, z + half + 5], WOOD),
    box(f, [a - half, a + half], [1, 4], [z - half, z + half], { front: { t: picture, fit: [256, 256] }, side: WOOD }),
  ]);
}

/** A long banner with a tail, hung from an iron arm. */
function banner(scene: Scene, f: Frame, a: number, top: number, tall = 150): void {
  const [half, paint] = [tall / 4, { t: BANNER.t, fit: BANNER.size } as Paint];
  scene.put("a banner", [
    box(f, [a - half - 6, a + half + 6], [3, 8], [top, top + 5], IRON),
    box(f, [a - half, a + half], [4, 6], [top - tall, top], { front: paint, side: "NULL" }),
  ]);
}

/** A heavy door in a frame of stone. */
function door(scene: Scene, f: Frame, a: number): void {
  scene.put("a door", [
    box(f, [a - 78, a - 60], [0, 14], [0, 150], STONE),
    box(f, [a + 60, a + 78], [0, 14], [0, 150], STONE),
    box(f, [a - 84, a + 84], [0, 18], [150, 174], { front: { t: TRIM, fit: [128, 32] }, side: STONE }),
    box(f, [a - 60, a + 60], [0, 5], [0, 150], { front: { t: "pi_bigdoor", fit: [256, 256] }, side: WOOD }),
  ]);
}

/** The great hearth: a fire in a niche, with a broad mantel and a hood over it. */
function hearth(scene: Scene, f: Frame): void {
  const wide = CELL;
  scene.must("the hearth", [
    box(f, [-wide - 26, -wide], [0, 14], [0, 108], STONE),
    box(f, [wide, wide + 26], [0, 14], [0, 108], STONE),
    box(f, [-wide - 36, wide + 36], [0, 22], [108, 130], { front: { t: TRIM, fit: [128, 32] }, side: STONE }),
    solid(
      f,
      [
        [wide + 24, 16, 130],
        [wide - 16, 5, 300],
      ].flatMap(([half = 0, o = 0, z = 0]): Point[] => [
        [-half, 0, z],
        [half, 0, z],
        [-half, o, z],
        [half, o, z],
      ]),
      STONE,
    ),
    box(f, [-wide, wide], [-CELL + 1, -CELL + 3], [0, NICHE], "BLACK"),
    box(f, [-wide, -wide + 2], [-CELL + 3, 0], [0, NICHE], "BLACK"),
    box(f, [wide - 2, wide], [-CELL + 3, 0], [0, NICHE], "BLACK"),
    ...[-24, 0, 24].map((a) => box(f, [a - 7, a + 7], [-48, -10], [0, 14], "cxloga")),
    box(f, [-34, 34], [-40, -30], [14, 24], "cxloga"),
    ...[-18, 3, 20].map((a, i) => box(f, [a - 6, a + 6], [-27 + i * 3, -16 + i * 2], [14, 17 + i], GLOW.warm)),
  ]);
  scene.sprite("sprites/fire.spr", place(f, [-14, -30, 46]), { scale: 0.7, framerate: 15 });
  scene.sprite("sprites/fire.spr", place(f, [16, -26, 42]), { scale: 0.6, framerate: 12 });
  scene.light(place(f, [0, 40, 50]), "255 140 50 260");
  scene.light(place(f, [0, -24, 70]), "255 120 40 120");
}

/** Knight's armour in a niche, on a stone foot, a halberd in its hand. `f` is the middle of the niche's opening. */
function armour(scene: Scene, f: Frame): void {
  const g = moved(f, -4, -30);
  const steel = "pi_buckets";
  const part = (x0: number, x1: number, o: number, z0: number, z1: number, paint: Paint = steel) =>
    box(g, [x0, x1], [-o, o], [z0, z1], paint);
  scene.must("armour", [
    box(f, [-32, 32], [-62, -4], [0, 14], STONE),
    part(-10, -2, 5, 14, 46),
    part(2, 10, 5, 14, 46),
    slab(
      g,
      [
        [-9, 46],
        [9, 46],
        [14, 78],
        [-14, 78],
      ],
      [-8, 8],
      steel,
    ),
    part(-20, -13, 5, 46, 80),
    part(13, 20, 5, 46, 80),
    part(-4, 4, 4, 78, 82, IRON),
    column(g, 8, 7, 5, [82, 98], steel),
    box(g, [-5, 5], [5.5, 7.5], [88, 91], "BLACK"),
    box(moved(g, 23, 6), [-1.5, 1.5], [-1.5, 1.5], [14, 128], WOOD),
    slab(
      moved(g, 23, 6),
      [
        [0, 104],
        [11, 98],
        [11, 122],
        [0, 116],
      ],
      [-1, 1],
      steel,
    ),
    ...frameOf(f, CELL / 2, NICHE),
  ]);
  scene.light(place(f, [0, 14, 120]), "255 200 130 110");
}

/** A flat stone frame around a niche, `half` its opening to each side. */
const frameOf = (f: Frame, half: number, high: number): Solid[] => [
  box(f, [-half - 12, -half], [0, 7], [0, high], STONE),
  box(f, [half, half + 12], [0, 7], [0, high], STONE),
  box(f, [-half - 16, half + 16], [0, 9], [high, high + 14], STONE),
];

/** A tall bookcase with a plinth and a carved top. */
function bookcase(scene: Scene, f: Frame, a: number, wide = 208): void {
  const half = wide / 2;
  scene.put("a bookcase", [
    box(f, [a - half, a + half], [0, 15], [0, 14], WOOD),
    box(f, [a - half, a - half + 10], [0, 14], [14, 236], WOOD),
    box(f, [a + half - 10, a + half], [0, 14], [14, 236], WOOD),
    box(f, [a - half + 10, a + half - 10], [0, 7], [14, 236], {
      front: { t: "cxwllbooksa", fit: [256, 256] },
      side: WOOD,
    }),
    box(f, [a - half - 6, a + half + 6], [0, 22], [236, 252], {
      front: { t: "cxdecwdc", fit: [128, 128] },
      side: WOOD,
    }),
  ]);
}

/** Curtains at a window's sides, drawn over its head. */
function curtains(scene: Scene, f: Frame): void {
  scene.masked.push(
    box(f, [-98, 98], [13, 13.5], [PANE.low - 84, PANE.high + 8], {
      front: { t: "{cxcrtna", fit: [256, 256] },
      side: "NULL",
      back: "NULL",
      top: "NULL",
      bottom: "NULL",
    }),
  );
  scene.must("a rod", [box(f, [-106, 106], [10, 17], [PANE.high + 6, PANE.high + 13], WOOD)]);
}

/** A keg lying on its side, its end towards the way: `a` and `z` its middle, from `back` to `front` out of the wall. */
function keg(f: Frame, a: number, z: number, radius: number, [back, front]: readonly [number, number]): Solid {
  const sides = 10;
  return solid(
    f,
    Array.from({ length: sides }, (_, i) => ((i + 0.5) / sides) * 2 * Math.PI).flatMap((angle): Point[] =>
      [back, front].map((o): Point => [a + Math.cos(angle) * radius, o, z + Math.sin(angle) * radius]),
    ),
    { front: { t: "pi_barrelt", fit: [128, 128] }, side: "cxbarrela", top: "cxbarrela", back: "NULL" },
  );
}

/** Two kegs and a third on top of them, on a rack in a niche. `f` is the middle of the niche's opening. */
function kegs(scene: Scene, f: Frame, roll: Random): void {
  const r = 27;
  const lying = (a: number, z: number) => keg(f, a, z, r, [-58, -8 + roll.between(-4, 2)]);
  const beam = (z: number) => [-50, -20].map((o) => box(f, [-62, 62], [o, o + 8], [z, z + 8], WOOD));
  scene.must("kegs", [
    ...beam(0),
    lying(-30, 8 + r),
    lying(30, 8 + r),
    ...beam(62),
    ...[-61, 56].flatMap((a) => [-50, -20].map((o) => box(f, [a, a + 5], [o, o + 8], [8, 62], WOOD))),
    lying(roll.between(-22, 22), 70 + r),
    ...frameOf(f, CELL, NICHE),
  ]);
  scene.light(place(f, [0, 6, 132]), "255 170 90 70");
}

/** A painted shield over two crossed swords. */
function shield(scene: Scene, f: Frame, a: number, z: number): void {
  const sword = (way: 1 | -1) => {
    const along = (t: number, by: number): readonly [number, number] => [
      a + way * (t * 0.7 - by * 0.7),
      z + t * 0.7 + by * 0.7,
    ];
    const o = way > 0 ? 2 : 4;
    return [
      slab(
        f,
        [along(-62, -2.5), along(58, -2.5), along(66, 0), along(58, 2.5), along(-62, 2.5)],
        [o, o + 1.5],
        "pi_buckets",
      ),
      slab(f, [along(-46, -13), along(-41, -13), along(-41, 13), along(-46, 13)], [o, o + 3], "pi_orrery04"),
    ];
  };
  scene.put("a shield", [
    ...sword(1),
    ...sword(-1),
    slab(
      f,
      [
        [a - 26, z + 30],
        [a + 26, z + 30],
        [a + 26, z - 4],
        [a + 14, z - 26],
        [a, z - 36],
        [a - 14, z - 26],
        [a - 26, z - 4],
      ],
      [7, 11],
      { front: { t: BANNER.t, fit: BANNER.size, part: [0.28, 0.86] }, side: IRON },
    ),
  ]);
}

/** A stained window, lit from behind. */
function stained(scene: Scene, f: Frame, a: number): void {
  const [half, low, high] = [42, 104, 272];
  const hung = scene.put("a stained window", [
    box(f, [a - half, a + half], [1, 3], [low, high], { front: { t: GLASS.t, fit: GLASS.size }, side: "NULL" }),
    box(f, [a - half - 12, a - half], [0, 10], [low, high], STONE),
    box(f, [a + half, a + half + 12], [0, 10], [low, high], STONE),
    box(f, [a - half - 18, a + half + 18], [0, 15], [low - 13, low], STONE),
    slab(
      f,
      [
        [a - half - 12, high],
        [a + half + 12, high],
        [a + half - 8, high + 30],
        [a, high + 42],
        [a - half + 8, high + 30],
      ],
      [0, 10],
      STONE,
    ),
  ]);
  if (hung) scene.light(place(f, [a, 44, 180]), "170 150 255 90");
}

/** Candles on an iron stand. */
function candles(scene: Scene, f: Frame, a: number, o: number): void {
  const g = moved(f, a, o);
  const stood = scene.put("candles", [
    column(g, 6, 11, 6, [0, 6], IRON),
    column(g, 4, 2, 2, [6, 64], IRON),
    box(g, [-20, 20], [-2, 2], [64, 67], IRON),
    ...[-18, 0, 18].map((x) => box(g, [x - 2.5, x + 2.5], [-2.5, 2.5], [67, x ? 79 : 84], GLOW.warm)),
  ]);
  if (stood) scene.light(place(g, [0, 12, 100]), "255 180 100 90");
}

const ROAD = { t: RUNNER.t, size: RUNNER.size, scale: 1 };
const FLAGS = { t: "DRKCRETE", size: 256, scale: 1 };
/** One way from the gate to the crystal: carpet in the hall, the library and the chapel, worn stone below. */
const PATHS: readonly { path: Path; beside: Paint }[] = [
  {
    path: {
      route: [
        [3, 7],
        [31, 7],
        [31, 11],
      ],
      street: 8,
      road: ROAD,
    },
    beside: HALL.paving,
  },
  {
    path: {
      route: [
        [31, 11],
        [31, 24],
      ],
      street: 8,
      road: ROAD,
    },
    beside: LIBRARY.paving,
  },
  {
    path: {
      route: [
        [31, 28],
        [31, 33],
        [7, 33],
        [7, 23],
      ],
      street: 8,
      road: FLAGS,
    },
    beside: CELLAR.paving,
  },
  {
    path: {
      route: [
        [7, 23],
        [7, 19],
        [23, 19],
      ],
      street: 8,
      road: ROAD,
    },
    beside: CHAPEL.paving,
  },
];

const gate = (high: number): GateSkin => ({ stone: STONE, wall: FINE, inside: "BLACK", tall: high });

/** The great hall: windows along the north, and the hearth between tapestries across from them. */
function hall(scene: Scene): void {
  const { drawing } = scene;
  const south = (col: number) => onWall(onPlan(drawing, col, 11, UPPER), 90);
  const north = (col: number) => onWall(onPlan(drawing, col, 3, UPPER), 270);
  for (let col = 7; col <= 27; col += BAY)
    rib(scene, frame(onPlan(drawing, col, 7, UPPER), 0), { spring: 300, high: HALL.high, thick: 26, paint: WOOD });
  const portalWall = onWall(onPlan(drawing, 3, 7, UPPER), 0);
  for (const a of [-206, 206]) {
    banner(scene, portalWall, a, 312);
    torch(scene, portalWall, a, 120);
  }
  hearth(scene, south(13));
  tapestry(scene, south(8.4), 0, 178, 136, TAPESTRIES[0]);
  tapestry(scene, south(21.5), 0, 178, 136, TAPESTRIES[1]);
  door(scene, south(25.62), 0);
  for (const col of [11, 15, 19, 23]) banner(scene, north(col), 0, 236);
  for (const col of [5, 10, 19, 23]) armour(scene, south(col + 0.5));
  // In the secret way's shaft, which is pitch dark without it.
  torch(scene, onWall(onPlan(drawing, 16, 13.5), 0), 0, 210, 110);
  const end = onWall(onPlan(drawing, 35, 7, UPPER), 180);
  for (const a of [-196, 196]) {
    tapestry(scene, end, a, 204, 92, TAPESTRIES[2]);
    torch(scene, end, a, 96);
  }
  for (const col of [6, 13, 20, 31]) chandelier(scene, onPlan(drawing, col, 7, UPPER + HALL.high), 110);
}

/** The library: books from the floor up on both sides, and one window to read by. */
function library(scene: Scene): void {
  const { drawing } = scene;
  const west = (row: number) => onWall(onPlan(drawing, 27, row, UPPER), 0);
  const east = (row: number) => onWall(onPlan(drawing, 35, row, UPPER), 180);
  passage(scene, frame(onPlan(drawing, 31, 11.5, UPPER), 270), LIBRARY.high, THRESHOLD);
  for (const row of [15, 19])
    rib(scene, frame(onPlan(drawing, 31, row, UPPER), 270), {
      spring: 300,
      high: LIBRARY.high,
      thick: 22,
      paint: WOOD,
    });
  passage(scene, frame(onPlan(drawing, 31, 23.5, UPPER), 270), LIBRARY.high, THRESHOLD);
  for (const row of [13.5, 17, 21]) {
    const wide = row === 13.5 ? 176 : 208;
    for (const f of [west(row), east(row)]) {
      if (f.out[0] < 0 && row === 17) curtains(scene, f);
      else bookcase(scene, f, 0, wide);
    }
  }
  for (const f of [west(19), east(15), west(15), east(19)]) torch(scene, f, 0, 150, 120);
  for (const row of [14, 20.5]) chandelier(scene, onPlan(drawing, 31, row, UPPER + LIBRARY.high), 70, 44);
  // Over the stair.
  for (const f of [west(26), east(26)]) torch(scene, f, 0, 96, 170);
}

/** The wine cellar: kegs along the walls and the great ones in their vault. */
function cellar(scene: Scene, roll: Random): void {
  const { drawing } = scene;
  const south = (col: number) => onWall(onPlan(drawing, col, 37), 90);
  const north = (col: number) => onWall(onPlan(drawing, col, 29), 270);
  passage(scene, frame(onPlan(drawing, 31, 28.5), 270), CELLAR.high, THRESHOLD);
  for (const col of [11, 15, 19, 23, 27])
    rib(scene, frame(onPlan(drawing, col, 33), 0), { spring: 190, high: CELLAR.high, thick: 30 });
  for (const col of [7, 13, 17, 21, 25, 31]) kegs(scene, south(col), roll);
  kegs(scene, north(13), roll);
  door(scene, north(25), 0);
  for (const col of [11, 19, 27]) torch(scene, south(col), 0, 100, 190);
  for (const col of [11, 23]) torch(scene, north(col), 0, 100, 190);
  for (const a of [-150, 150]) torch(scene, onWall(onPlan(drawing, 3, 33), 0), a, 110);
  // The vault: three kegs as tall as a man and a half, and a pillar where it opens.
  const back = onWall(onPlan(drawing, 19, 26), 270);
  for (const a of [-168, 0, 168]) {
    scene.must("a great keg", [
      box(back, [a - 62, a - 40], [30, 130], [0, 30], WOOD),
      box(back, [a + 40, a + 62], [30, 130], [0, 30], WOOD),
      keg(back, a, 92, 74, [20, 140]),
      box(back, [a - 5, a + 5], [140, 150], [40, 48], IRON),
    ]);
  }
  scene.light(place(back, [-84, 165, 170]), "255 160 80 150");
  scene.light(place(back, [84, 165, 170]), "255 160 80 150");
}

/** The armoury: shields and swords where the players start. */
function armoury(scene: Scene): void {
  const { drawing } = scene;
  passage(scene, frame(onPlan(drawing, 7, 27.5), 270), CELLAR.high, THRESHOLD);
  passage(scene, frame(onPlan(drawing, 7, 23.5), 270), CELLAR.high, THRESHOLD);
  const [west, east] = [onWall(onPlan(drawing, 3, 25.3), 0), onWall(onPlan(drawing, 11, 25.3), 180)];
  for (const f of [west, east]) {
    shield(scene, f, 0, 158);
    for (const a of [-74, 74]) torch(scene, f, a, 120, 130);
  }
}

/** The chapel: stained glass and candles around the crystal. */
function chapel(scene: Scene): void {
  const { drawing } = scene;
  const north = (col: number) => onWall(onPlan(drawing, col, 15), 270);
  const south = (col: number) => onWall(onPlan(drawing, col, 23), 90);
  const west = (row: number) => onWall(onPlan(drawing, 3, row), 0);
  for (const col of [11, 15, 19])
    rib(scene, frame(onPlan(drawing, col, 19), 0), { spring: 230, high: CHAPEL.high, thick: 26 });
  for (const f of [north(5), north(9), north(13), south(13), south(17), west(17), west(21)]) stained(scene, f, 0);
  for (const f of [north(7), north(11), south(15), west(19)]) torch(scene, f, 0, 110, 120);
  for (const col of [7, 15]) chandelier(scene, onPlan(drawing, col, 19, CHAPEL.high), 80, 44);
  const altar = onWall(onPlan(drawing, 23, 19), 180);
  for (const a of [-206, 206]) {
    candles(scene, altar, a, 26);
    banner(scene, altar, a, 312);
  }
}

/** Panelling behind the library's shelves, a picture's width for each bay. */
function panelling(scene: Scene): void {
  const { drawing } = scene;
  for (const row of [13, 15, 17, 19, 21])
    for (const [col, yaw] of [
      [27, 0],
      [35, 180],
    ] as const) {
      const f = onWall(onPlan(drawing, col, row + 1, UPPER), yaw);
      const behind = yaw === 180 && (row === 15 || row === 17);
      // The bookcases stand against it, so it is no wall of its own.
      if (!behind) scene.detail.push(box(f, [-CELL, CELL], [0, 2], [0, 256], { front: PANEL, side: "NULL" }));
    }
}

export const castle: Look = {
  wads: ["chateau.wad", "de_piranesi.wad", "cs_cbble.wad", "de_storm.wad", "cs_dust.wad", "halflife.wad"],
  sky: "morningdew",
  sun: { light: "255 206 150 420", yaw: 290, pitch: -38, sky: "190 180 190 150" },
  bases: {
    low: { top: STONE, bottom: STONE, side: "pi_cratebig" },
    middle: { top: STONE, bottom: STONE, side: "pi_crateret" },
    rampart: { top: STONE, bottom: STONE, side: WALL },
    store: STONE,
    puddle: "STONE",
  },
  dress(scene, roll) {
    const { drawing } = scene;
    building(scene, windows(scene));
    const from = frame(onPlan(drawing, 3, 7, UPPER), 0);
    const to = frame(onPlan(drawing, 23, 19), 180);
    signBoard(scene, onWall(onPlan(drawing, 35, 7, UPPER), 180), 180, 0, 204, [256, 128], WOOD);
    signBoard(scene, onWall(onPlan(drawing, 3, 33), 0), 0, 0, 180, [192, 96], WOOD);
    portal(scene, from, gate(TOP - UPPER));
    crystal(scene, to, { ...gate(TOP), inside: FINE }, { side: TRIM, top: STONE });
    hall(scene);
    library(scene);
    cellar(scene, roll);
    armoury(scene);
    chapel(scene);
    panelling(scene);
  },
};
