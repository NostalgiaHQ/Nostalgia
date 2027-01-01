// Šiauliai boulevard on a summer's day: Vilniaus gatvė, Lithuania's first street for people on foot, one straight line of
// grey paving between red pavements, plastered houses with shops below, lime trees, lamps and benches. The houses are like
// those that stand there, not copies of any; the rooster's clock, the gnomes and the sun fountain are our own.
import { CELL } from "@nostalgia/protocol/towerDefence";
import { type Stretch, stretches, tallOf } from "../drawing.ts";
import type { Point, Solid } from "../mapFile.ts";
import { street } from "../photoTextures.ts";
import {
  block,
  bulk,
  crystal,
  fences,
  type GateSkin,
  ground,
  onPlan,
  portal,
  type Scene,
  signBoard,
  skyBox,
} from "../scene.ts";
import {
  box,
  column,
  type Frame,
  frame,
  leaning,
  moved,
  onWall,
  type Paint,
  type Paints,
  slab,
  solid,
} from "../solids.ts";
import type { Look } from "./look.ts";

const IRON = street("iron");
const GRANITE = street("granit");
const PLASTER = street("plast");
const WOOD = street("wood");
const CHALK = street("chalk");
const GOLD = street("gold");

/** How tall a ground floor is, a shop's name over it, and what is left for the cornice. */
const SHOP = 128;
const ATTIC = 16;
/** How far a house's front stands out of its bulk. */
const FRONT = 8;

/** The fronts from the crystal to the portal, and round each square: which plaster, which shop, which balconies, which name. */
type House = { wall: string; shop: string; names?: readonly string[]; balconies?: readonly number[]; cloth?: string };
const HOUSES: Readonly<Record<string, House>> = {
  "N 3": { wall: "cream", shop: "shop1", names: ["s_knygos"], balconies: [1, 2] },
  "N 11": { wall: "grey", shop: "shop2", names: ["s_duona", "s_kinas"], cloth: "green" },
  "N 21": { wall: "ochre", shop: "shop3", names: ["s_geles"] },
  "N 29": { wall: "white", shop: "shop1", names: ["s_zaislai"], balconies: [0, 1, 2, 3] },
  "N 37": { wall: "cream", shop: "shop2" },
  "N 43": { wall: "rose", shop: "shop2", names: ["s_zaidimai"], balconies: [1, 2] },
  "N 51": { wall: "amber", shop: "shop3", names: ["s_kavine"], balconies: [0, 2, 4], cloth: "orange" },
  "N 61": { wall: "bank", shop: "shop2" },
  "S 3": { wall: "ochre", shop: "shop3", names: ["s_ledai"], cloth: "red" },
  "S 13": { wall: "white", shop: "shop1" },
  "S 23": { wall: "amber", shop: "shop2", names: ["s_kinas"], balconies: [0, 3] },
  "S 31": { wall: "cream", shop: "shop1", names: ["s_duona"], balconies: [1] },
  "S 37": { wall: "grey", shop: "shop3" },
  "S 43": { wall: "white", shop: "shop3", names: ["s_knygos"], balconies: [1, 2], cloth: "green" },
  "S 51": { wall: "cream", shop: "shop2", names: ["s_zaislai"] },
  "S 59": { wall: "rose", shop: "shop1", names: ["s_kavine"] },
  "S 65": { wall: "grey", shop: "shop1", names: ["s_geles"], balconies: [0, 1, 2, 3] },
};
const ROOM = 128;

/** How many floors fit over the shops, and how tall each is. */
function floorsOf(tall: number): { count: number; high: number } {
  const count = Math.round((tall - SHOP - ATTIC) / 112);
  return { count, high: (tall - SHOP - ATTIC) / count };
}

/** A house's front: the shops, and the floors over them. */
function front(scene: Scene, s: Stretch, { wall, shop }: House): void {
  const wallAt = onWall([...s.start, s.foot], s.yaw);
  const { count, high } = floorsOf(s.tall);
  const rooms = Math.max(1, Math.round(s.length / ROOM));
  const top = SHOP + count * high;
  scene.world.push(
    box(wallAt, [0, s.length], [0, FRONT], [0, SHOP], {
      front: { t: street(shop), fit: [rooms * 128, 128] },
      side: PLASTER,
    }),
    box(wallAt, [0, s.length], [0, FRONT], [SHOP, top], {
      front: { t: street(wall), fit: [rooms * 128, count * 112] },
      side: PLASTER,
    }),
  );
}

/** What is on a front: a cornice, a rain pipe, names, awnings and balconies. All fronts stand before, so that nothing reaches into one. */
function trimmings(scene: Scene, s: Stretch, { wall, names = [], balconies = [], cloth }: House): void {
  const { count, high } = floorsOf(s.tall);
  const rooms = Math.max(1, Math.round(s.length / ROOM));
  const room = s.length / rooms;
  const top = SHOP + count * high;
  const f = moved(onWall([...s.start, s.foot], s.yaw), 0, FRONT);
  scene.detail.push(
    box(f, [0, s.length], [-FRONT, 14], [top, s.tall], { side: wall === "bank" ? IRON : PLASTER }),
    box(f, [0, s.length], [-FRONT, 20], [s.tall, s.tall + 6], IRON),
    box(f, [0, s.length], [0, 5], [SHOP - 2, SHOP + 4], CHALK),
  );
  // Rain pipes where two houses meet.
  scene.put("a rain pipe", [box(f, [3, 9], [1, 7], [0, top], IRON)]);
  names.forEach((name, i) => {
    const a = (rooms > 2 * i + 1 ? 2 * i + 1 : i + 0.5) * room;
    scene.put("a shop's name", [
      box(f, [a - 56, a + 56], [0, 7], [SHOP + 5, SHOP + 33], {
        front: { t: street(name), fit: [128, 32] },
        side: IRON,
      }),
    ]);
  });
  if (cloth)
    for (let i = 0; i < rooms; i++) {
      const [a0, a1] = [i * room + 14, (i + 1) * room - 14];
      const edge = (o: number, z: number): Point[] =>
        [a0, a1].flatMap((a): Point[] => [
          [a, o, z],
          [a, o, z + 2],
        ]);
      scene.put("an awning", [
        solid(f, [...edge(0, 120), ...edge(40, 100)], street(cloth)),
        box(f, [a0, a1], [39, 41], [88, 101], street(cloth)),
      ]);
    }
  for (const i of balconies.filter((each) => each < rooms))
    for (let floor = 0; floor < count; floor += i % 2 ? 1 : 2) balcony(scene, f, (i + 0.5) * room, SHOP + floor * high);
}

/** A stone slab with an iron rail, and flowers on some. */
function balcony(scene: Scene, f: Frame, a: number, z: number): void {
  const [half, out, low] = [50, 34, z + 6];
  const fits = scene.put("a balcony", [
    box(f, [a - half, a + half], [0, out], [low, low + 7], { side: CHALK, top: GRANITE }),
  ]);
  if (!fits) return;
  const rail: Paint = { t: street("rail"), scale: 1 };
  const [z0, z1] = [low + 7, low + 39];
  const sheet = (along: readonly [number, number], deep: readonly [number, number], front: boolean) =>
    box(f, along, deep, [z0, z1], {
      front: front ? rail : "NULL",
      back: front ? rail : "NULL",
      side: front ? "NULL" : rail,
      top: "NULL",
      bottom: "NULL",
    });
  scene.masked.push(
    sheet([a - half, a + half], [out - 2, out - 1], true),
    sheet([a - half, a - half + 1], [0, out - 2], false),
    sheet([a + half - 1, a + half], [0, out - 2], false),
  );
  if (Math.round(a + z) % 3 === 0) flowers(scene, moved(f, a, out + 2, z1 - 12), 40);
}

/** A row of flowers, `half` to each side. */
function flowers(scene: Scene, f: Frame, half: number): void {
  const paint: Paint = { t: street("flower"), scale: 0.75 };
  scene.masked.push(
    box(f, [-half, half], [0, 1], [0, 24], { front: paint, back: paint, side: "NULL", top: "NULL", bottom: "NULL" }),
  );
}

/** Lime trees: a trunk in an iron guard over a grate, and a crown of three sheets that cross in one line. */
function tree(scene: Scene, f: Frame, size: number, guarded: boolean): boolean {
  const trunk = 96 * size;
  const wood = [column(f, 6, 7 * size, 5 * size, [0, trunk + 50 * size], street("bark"))];
  if (guarded) wood.push(box(f, [-30, 30], [-30, 30], [0, 1], IRON));
  if (!scene.put("a tree", wood)) return false;
  const leaves: Paint = { t: street("tree"), fit: [192, 192] };
  const half = 92 * size;
  for (const turn of [0, 60, 120]) {
    const g = frame(f.at, turn + (Math.round(f.at[0]) % 50));
    scene.masked.push(
      box(g, [-half, half], [-0.5, 0.5], [trunk - 34 * size, trunk + 150 * size], {
        front: leaves,
        back: leaves,
        side: "NULL",
        top: "NULL",
        bottom: "NULL",
      }),
    );
  }
  if (guarded) {
    const bars: Paint = { t: street("guard"), fit: [64, 96] };
    for (const turn of [0, 90, 180, 270])
      scene.masked.push(
        box(frame(f.at, turn), [-15, 15], [14, 15], [1, 82], {
          front: bars,
          side: "NULL",
          back: bars,
          top: "NULL",
          bottom: "NULL",
        }),
      );
  }
  return true;
}

/** A tall lamp whose arm reaches over the street. `f` looks at the street. */
const lamp = (scene: Scene, f: Frame): boolean =>
  scene.put("a lamp", [
    column(f, 6, 7, 6, [0, 40], IRON),
    column(f, 4, 4, 3, [40, 236], IRON),
    solid(
      f,
      [-1.5, 1.5].flatMap((a): Point[] => [
        [a, -12, 226],
        [a, -12, 229],
        [a, 62, 244],
        [a, 62, 247],
      ]),
      IRON,
    ),
    box(f, [-6, 6], [52, 88], [242, 248], { side: IRON, bottom: CHALK }),
  ]);

const bench = (scene: Scene, f: Frame): boolean =>
  scene.put("a bench", [
    box(f, [-40, 40], [-10, 10], [16, 20], WOOD),
    ...[-30, 30].map((a) => box(f, [a - 4, a + 4], [-9, 9], [0, 16], IRON)),
  ]);

const bin = (scene: Scene, f: Frame): boolean =>
  scene.put("a bin", [column(f, 8, 9, 10, [0, 34], IRON), column(f, 8, 11, 7, [34, 40], IRON)]);

/** A round tub of flowers. */
function tub(scene: Scene, f: Frame): void {
  if (!scene.put("a tub", [column(f, 10, 22, 26, [0, 22], { side: IRON, top: street("grass") })])) return;
  for (const turn of [0, 90]) flowers(scene, moved(frame(f.at, turn + 20), 0, 0, 19), 24);
}

/** The low chain between the paving and the red pavement, with a flat stone kerb under it. */
function chain(scene: Scene, [from, to]: readonly [number, number], row: number, north: boolean): void {
  const f = frame(onPlan(scene.drawing, north ? from : to, row), north ? 270 : 90);
  const long = (to - from) * CELL;
  const links: Paint = { t: street("chain"), scale: 0.75 };
  scene.masked.push(
    box(f, [0, long], [-9, -8], [1, 37], { front: links, back: links, side: "NULL", top: "NULL", bottom: "NULL" }),
  );
  scene.detail.push(box(f, [0, long], [-16, 0], [0, 1.5], GRANITE));
}

/** A rooster cut out of gilded sheet: `f` is where its feet are, its beak along the frame. */
function rooster(f: Frame): Solid[] {
  const cut = (outline: readonly (readonly [number, number])[], thick: number, paint: Paint = GOLD) =>
    slab(f, outline, [-thick, thick], paint);
  return [
    column(f, 4, 2.5, 2.5, [0, 16], IRON),
    // Body, neck, head and beak.
    cut(
      [
        [-16, 24],
        [-8, 14],
        [8, 14],
        [17, 26],
        [10, 36],
        [-12, 34],
      ],
      6,
    ),
    cut(
      [
        [6, 30],
        [17, 26],
        [22, 50],
        [12, 52],
      ],
      4,
    ),
    cut(
      [
        [11, 50],
        [22, 48],
        [25, 57],
        [18, 62],
        [11, 59],
      ],
      4,
    ),
    cut(
      [
        [24, 52],
        [34, 53],
        [25, 57],
      ],
      2,
    ),
    // Comb and wattle.
    cut(
      [
        [9, 59],
        [12, 69],
        [16, 61],
      ],
      2,
      street("red"),
    ),
    cut(
      [
        [14, 61],
        [19, 71],
        [22, 60],
      ],
      2,
      street("red"),
    ),
    cut(
      [
        [21, 49],
        [26, 42],
        [25, 51],
      ],
      2,
      street("red"),
    ),
    // Three tail feathers.
    cut(
      [
        [-14, 32],
        [-20, 62],
        [-30, 58],
        [-16, 26],
      ],
      2,
    ),
    cut(
      [
        [-15, 28],
        [-34, 52],
        [-42, 44],
        [-16, 24],
      ],
      2,
    ),
    cut(
      [
        [-15, 25],
        [-42, 38],
        [-44, 28],
        [-14, 22],
      ],
      2,
    ),
  ];
}

/** The meeting place: a granite pillar with a clock on each side and a gilded rooster on top. */
function clock(scene: Scene, f: Frame): void {
  const face: Paint = { t: street("clock"), fit: [64, 64] };
  const faces: Paints = { front: face, back: face, side: face, top: WOOD, bottom: WOOD };
  const top = moved(f, 0, 0, 338);
  scene.must("the rooster's clock", [
    column(f, 8, 70, 66, [0, 7], GRANITE),
    box(f, [-24, 24], [-24, 24], [7, 250], GRANITE),
    box(f, [-7, 7], [24, 27], [60, 250], WOOD),
    box(f, [-7, 7], [-27, -24], [60, 250], WOOD),
    box(f, [-32, 32], [-32, 32], [238, 250], WOOD),
    box(f, [-29, 29], [-29, 29], [250, 308], faces),
    ...[-1, 1].flatMap((x) => [-1, 1].map((y) => box(moved(f, x * 30, y * 30), [-5, 5], [-5, 5], [250, 308], WOOD))),
    solid(
      f,
      [-1, 1].flatMap((x) =>
        [-1, 1].flatMap((y): Point[] => [
          [x * 42, y * 42, 308],
          [x * 42, y * 42, 314],
          [x * 9, y * 9, 338],
        ]),
      ),
      { side: IRON, top: IRON, bottom: WOOD },
    ),
    ...rooster(top),
  ]);
}

/** A stone gnome of our own, on a plinth: a red hat, a round nose over a long beard, and hands on his belly. */
function gnome(scene: Scene, f: Frame, size: number): void {
  const g = moved(f, 0, 0, 36);
  const ring = (
    [a, o]: readonly [number, number],
    sides: number,
    [r0, r1]: readonly [number, number],
    [z0, z1]: readonly [number, number],
    paint: Paints = PLASTER,
  ) => column(moved(g, a * size, o * size), sides, r0 * size, r1 * size, [z0 * size, z1 * size], paint);
  /** The same outline low and high, the upper one smaller or moved. */
  const shape = (corners: readonly Point[], paint: Paints) =>
    solid(
      g,
      corners.map(([a, o, z]): Point => [a * size, o * size, z * size]),
      paint,
    );
  const beard: Point[] = [
    [-15, 11, 52],
    [15, 11, 52],
    [-13, 19, 50],
    [13, 19, 50],
    [-10, 25, 34],
    [10, 25, 34],
    [0, 25, 20],
    [0, 18, 20],
    [-10, 15, 34],
    [10, 15, 34],
  ];
  scene.must("a gnome", [
    box(f, [-29, 29], [-27, 27], [0, 36], { side: GRANITE, top: GRANITE }),
    // Boots, a round belly in a green coat with a belt, and the head.
    ...[-10, 10].map((a) => ring([a, 6], 8, [10, 8], [0, 9], WOOD)),
    ring([0, 0], 10, [19, 24], [6, 20], street("green")),
    ring([0, 0], 10, [25, 25], [20, 25], WOOD),
    ring([0, 0], 10, [24, 15], [25, 46], street("green")),
    ring([0, 1], 10, [15, 16], [44, 62]),
    shape(beard, CHALK),
    ring([0, 18], 8, [2.5, 4.5], [51, 55]),
    ring([0, 18], 8, [4.5, 2.5], [55, 59]),
    // The hat: a brim, and a tip that leans back.
    ring([0, 1], 10, [20, 19], [60, 66], street("red")),
    leaning(g, 10, [[0, size, 66 * size], 17 * size], [[2 * size, -5 * size, 92 * size], 8 * size], street("red")),
    leaning(
      g,
      8,
      [[2 * size, -5 * size, 92 * size], 8 * size],
      [[5 * size, -13 * size, 108 * size], 2 * size],
      street("red"),
    ),
    // Arms, and hands that meet under the beard.
    ...[-1, 1].map((x) =>
      leaning(
        g,
        6,
        [[x * 19 * size, 0, 40 * size], 6 * size],
        [[x * 20 * size, 15 * size, 24 * size], 5 * size],
        street("green"),
      ),
    ),
    ...[-1, 1].map((x) => ring([x * 16, 20], 6, [5, 5], [20, 28])),
  ]);
}

/** The garden: grass behind a low wall of field stones, three gnomes, and old trees. */
function garden(scene: Scene): void {
  const { drawing } = scene;
  const at = (col: number, row: number, z = 0) => onPlan(drawing, col, row, z);
  const wall: Paint = { t: street("stone"), scale: 0.5 };
  scene.world.push(
    block(at(13, 22), at(23, 18.3, 30), { side: PLASTER, top: street("grass") }),
    block(at(13, 18.3), at(23, 18, 34), { side: wall, top: CHALK }),
  );
  const facing = (col: number, row: number) => frame(at(col, row, 30), 90);
  gnome(scene, facing(16.2, 19.4), 0.86);
  gnome(scene, facing(18, 19.1), 1);
  gnome(scene, facing(19.8, 19.4), 0.78);
  for (const [col, row, size] of [
    [14.2, 20.4, 1.35],
    [17.1, 21, 1.5],
    [21.6, 20.2, 1.4],
  ] as const)
    tree(scene, facing(col, row), size, false);
}

/** The sun fountain: two bowls of water, and over them a gilded sun, as the city is called the sun's. */
function fountain(scene: Scene, f: Frame): void {
  const bowl = (radius: number, [low, high]: readonly [number, number]) => [
    column(f, 12, radius - 6, radius, [low, high], GRANITE),
    column(f, 12, radius - 7, radius - 7, [high, high + 1], street("water")),
  ];
  const sun = moved(f, 0, 0, 150);
  scene.must("the sun fountain", [
    ...bowl(104, [0, 26]),
    column(f, 8, 16, 12, [26, 74], GRANITE),
    ...bowl(50, [74, 88]),
    column(f, 8, 8, 5, [88, 118], GRANITE),
    slab(
      sun,
      Array.from(
        { length: 12 },
        (_, i) => [Math.cos((i * Math.PI) / 6) * 24, Math.sin((i * Math.PI) / 6) * 24] as const,
      ),
      [-5, 5],
      GOLD,
    ),
    ...Array.from({ length: 12 }, (_, i) => {
      const at = (turn: number, far: number) =>
        [Math.cos(((i + turn) * Math.PI) / 6) * far, Math.sin(((i + turn) * Math.PI) / 6) * far] as const;
      return slab(sun, [at(-0.3, 25), at(0.3, 25), at(0, i % 2 ? 38 : 48)], [-2, 2], GOLD);
    }),
  ]);
}

/** A cafe's table under a parasol, with two stools. */
function table(scene: Scene, f: Frame, cloth: string): void {
  scene.put("a parasol", [
    column(f, 4, 2, 2, [0, 104], CHALK),
    column(f, 8, 66, 4, [92, 118], { side: street(cloth), bottom: street(cloth) }),
    column(f, 8, 22, 22, [32, 35], WOOD),
    ...[-34, 34].map((a) => column(moved(f, a, 6), 6, 9, 10, [0, 21], { side: IRON, top: WOOD })),
  ]);
}

/** What stands along the pavements. `look` is which way the street is. */
function pavement(scene: Scene, row: number, look: number, cols: readonly (readonly [number, number])[]): void {
  const north = look === 270;
  const near = north ? row + 1.45 : row + 0.55;
  const at = (col: number, r: number) => frame(onPlan(scene.drawing, col, r), look);
  for (const [from, to] of cols) {
    const count = Math.max(1, Math.round((to - from) / 7));
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const col = from + (i + 0.5) * step;
      tree(scene, at(col, near), 0.92, true);
      if (i % 2 === (north ? 0 : 1)) lamp(scene, at(col + step / 2, near));
      else tub(scene, at(col + step / 2, near));
      if (i % 2) bench(scene, at(col + step / 4, near));
      else bin(scene, at(col - step / 4, near));
    }
  }
}

/** Which house a wall belongs to. Round a square's corner it goes on without names, balconies or awnings. */
function houseAt({ yaw, cells }: Stretch): House {
  const col = Math.min(...cells.map(([c]) => c));
  const row = cells[0]![1];
  const sideways = yaw === 0 || yaw === 180;
  if (sideways && (col < 3 || col > 72))
    // At the street's ends. No balcony next to a gate: its arch needs the room.
    return {
      wall: col < 3 ? "amber" : "white",
      shop: "shop2",
      balconies: [cells.some(([, r]) => r === 6) === (yaw === 0) ? 1 : 0],
    };
  const side = row < 12 ? "N" : "S";
  const first = Object.keys(HOUSES).findLast((key) => key.startsWith(side) && Number(key.slice(2)) <= col);
  const { wall, shop, ...hung } = HOUSES[first!]!;
  return { wall, shop, ...(sideways ? {} : hung) };
}

const GATE: GateSkin = { stone: GRANITE, wall: PLASTER, inside: "BLACK", tall: tallOf("7") };

/** The houses at the street's ends, whose middles are the two gates. */
function ends(scene: Scene): void {
  for (const [col, yaw, wall] of [
    [3, 0, "amber"],
    [73, 180, "white"],
  ] as const) {
    const f = onWall(onPlan(scene.drawing, col, 12), yaw);
    const { count, high } = floorsOf(tallOf("7"));
    const [low, top] = [SHOP + high, SHOP + count * high];
    scene.world.push(
      box(f, [-128, 128], [0, FRONT], [low, top], {
        front: { t: street(wall), fit: [256, (count - 1) * 112] },
        side: PLASTER,
        bottom: PLASTER,
      }),
    );
    scene.detail.push(
      box(f, [-128, 128], [0, FRONT + 14], [top, top + ATTIC], PLASTER),
      box(f, [-128, 128], [0, FRONT + 20], [top + ATTIC, top + ATTIC + 6], IRON),
    );
  }
}

export const siauliai: Look = {
  wads: ["halflife.wad"],
  sky: "TrainYard",
  sun: { light: "255 238 208 160", yaw: 222, pitch: -46, sky: "196 214 244 150" },
  bases: {
    low: { top: GRANITE, bottom: GRANITE, side: street("brick") },
    middle: { top: GRANITE, bottom: GRANITE, side: WOOD },
    rampart: { top: GRANITE, bottom: GRANITE, side: street("stone") },
    store: GRANITE,
    puddle: "STONE",
  },
  dress(scene) {
    const { drawing } = scene;
    // One straight street: everything is in sight from everywhere, and cuts across it would hide nothing.
    scene.airy = true;
    scene.leafLight = 0.32;
    const at = (col: number, row: number, z = 0) => onPlan(drawing, col, row, z);
    const brick = street("brick");
    ground(scene, { way: street("slab"), yard: brick, land: brick });
    bulk(scene, () => ({ side: PLASTER, top: street("roof"), bottom: PLASTER }), PLASTER);
    const [from, to] = [frame(at(73, 12), 180), frame(at(3, 12), 0)];
    // Nostalgia's signs hang on two houses like posters over a street.
    signBoard(scene, moved(onWall(at(33, 6), 270), 0, FRONT), 270, 0, 300, [256, 128], IRON);
    signBoard(scene, moved(onWall(at(55, 18), 90), 0, FRONT), 90, 0, 300, [256, 128], IRON);
    clock(scene, frame(at(25, 5.2), 270));
    garden(scene);
    fountain(scene, frame(at(40, 19.6), 90));
    const houses = stretches(drawing, /[1-9]/, /[,.P-]/).map((s) => [s, houseAt(s)] as const);
    for (const [s, look] of houses) front(scene, s, look);
    for (const [s, look] of houses) trimmings(scene, s, look);
    ends(scene);
    portal(scene, from, GATE);
    crystal(scene, to, GATE, GRANITE);
    chain(scene, [3, 73], 8, true);
    chain(scene, [3, 73], 16, false);
    for (const [col, row, cloth] of [
      [60.3, 18.9, "orange"],
      [62, 20.2, "orange"],
      [63.7, 18.9, "orange"],
    ] as const)
      table(scene, frame(at(col, row), 90), cloth);
    bench(scene, frame(at(22.4, 5), 0));
    bench(scene, frame(at(27.6, 5), 180));
    for (const col of [22.5, 27.5]) tree(scene, frame(at(col, 3.4), 270), 1.15, true);
    for (const col of [38, 42]) tree(scene, frame(at(col, 4), 270), 1.2, true);
    bench(scene, frame(at(40, 3), 270));
    tub(scene, frame(at(40, 5.4), 270));
    pavement(scene, 6, 270, [
      [5, 36.5],
      [43.5, 71],
    ]);
    pavement(scene, 16, 90, [
      [4, 12.5],
      [23.5, 36.5],
      [43.5, 71],
    ]);
    skyBox(scene, 192);
    fences(scene);
  },
};
