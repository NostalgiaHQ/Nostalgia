// A cartoon suburb on a summer's day: boarded houses in candy colours behind picket fences, a donut shop and an arcade, and
// in the gardens the giant things its children grew up with: tapes, floppy disks, a smiling monitor. All our own drawings.
import { CELL } from "@nostalgia/protocol/towerDefence";
import { SILL } from "../arena.ts";
import { drawnAt, type Stretch, stretches, tallOf, yardBacks, yardsOf } from "../drawing.ts";
import type { Point } from "../mapFile.ts";
import type { Path } from "../pathway.ts";
import {
  block,
  bulk,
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
import { boards, flat, type HouseColour, TOON } from "../toonTextures.ts";
import type { Look } from "./look.ts";

const INK = flat("INK");
const WHITE = flat("WHITE");

/** What colour a house is, by its number on the plan. */
const COLOURS: Readonly<Record<string, HouseColour>> = { 1: "YELLOW", 2: "PINK", 3: "BLUE", 4: "MINT" };
const wallOf = (mark: string) => boards(COLOURS[mark] ?? "MINT");
const roofPaint = (mark: string) => TOON.roofs["13".includes(mark) ? 0 : 1];

/** How far a roof reaches back, which is all of it that anyone sees, and how far over the wall. */
const ROOF = { deep: 62, rise: 54, eaves: 14 } as const;

/** Whether the roof ends at each end of a wall: it runs on against a house that is as tall or taller. */
function endsOf(scene: Scene, s: Stretch): readonly [boolean, boolean] {
  const step = { 270: [1, 0], 90: [-1, 0], 0: [0, -1], 180: [0, 1] }[s.yaw] ?? [0, 0];
  const beyond = ([col, row]: readonly [number, number], by: number) =>
    drawnAt(scene.drawing, [col + step[0]! * by, row + step[1]! * by]);
  const ends = (mark: string) => !/[1-9]/.test(mark) || mark < s.mark;
  return [ends(beyond(s.cells[0]!, -1)), ends(beyond(s.cells.at(-1)!, 1))];
}

/** A shingled roof over a wall: it slopes back from its white eaves, and down at the ends where the house stands free. */
function roof(scene: Scene, f: Frame, s: Stretch, [first, last] = endsOf(scene, s)): void {
  const { length, tall, mark } = s;
  const [low, high] = [first ? -8 : 0, length + (last ? 8 : 0)];
  const corners = (z: number): Point[] =>
    [low, high].flatMap((a) => [ROOF.eaves, -ROOF.deep].map((o): Point => [a, o, z]));
  const hip = Math.min(ROOF.deep, length / 3);
  scene.detail.push(
    solid(
      f,
      [
        ...corners(tall - 2),
        ...corners(tall + 6),
        [low + (first ? hip : 0), -ROOF.deep, tall + 6 + ROOF.rise],
        [high - (last ? hip : 0), -ROOF.deep, tall + 6 + ROOF.rise],
      ],
      { side: WHITE, bottom: WHITE, back: "NULL", top: roofPaint(mark) },
    ),
    // The line a pen would draw under the eaves.
    box(f, [low, high], [0, ROOF.eaves + 0.6], [tall - 5, tall - 2], INK),
  );
}

/** White boards at a house's corners, and a grey foot. */
function edges(scene: Scene, f: Frame, { length, tall }: Stretch): void {
  for (const [a0, a1] of [
    [0, 9],
    [length - 9, length],
  ] as const)
    scene.detail.push(box(f, [a0, a1], [0, 3], [0, tall - 5], { front: WHITE, side: INK }));
  scene.detail.push(box(f, [9, length - 9], [0, 2.5], [0, 10], { side: flat("GREY"), top: INK }));
}

const around = (f: Frame, a: number, half: number, [low, high]: readonly [number, number], out: number, paint: Paint) =>
  box(f, [a - half, a + half], [0, out], [low, high], { front: paint, side: INK });

/** A window with shutters and a box of flowers under it. */
function windowAt(scene: Scene, f: Frame, a: number, low: number, size: number, shutters: string, flowers: boolean) {
  const half = size / 2;
  const made = [around(f, a, half, [low, low + size], 4, TOON.window)];
  for (const side of [-1, 1]) made.push(around(f, a + side * (half + 8), 7, [low, low + size], 2.5, shutters));
  if (flowers)
    made.push(
      box(f, [a - half, a + half], [0, 12], [low - 12, low - 2], { side: flat("WOOD"), top: INK }),
      box(f, [a - half + 2, a + half - 2], [2, 11], [low - 2, low + 6], TOON.leaf),
      ...[-0.6, -0.1, 0.45].map((at, i) =>
        box(f, [a + at * half - 3, a + at * half + 3], [10, 13], [low - 1, low + 6], flat(i % 2 ? "WHITE" : "FROST")),
      ),
    );
  scene.put("a window", made);
}

/** A front door on a step, with a little roof over it where the house is tall enough. */
function door(scene: Scene, f: Frame, a: number, { tall, mark }: Stretch): void {
  const made = [
    box(f, [a - 34, a + 34], [0, 20], [0, 7], { side: flat("GREY"), top: WHITE }),
    around(f, a, 29, [7, 99], 3, WHITE),
    around(f, a, 23, [7, 93], 5, TOON.door),
  ];
  if (tall > 130)
    made.push(
      solid(
        f,
        [
          ...[-40, 40].flatMap((x) => [0, 28].map((o): Point => [a + x, o, 102])),
          ...[-40, 40].flatMap((x) => [0, 28].map((o): Point => [a + x, o, 107])),
          [a, 0, 128],
          [a, 28, 128],
        ],
        { front: WHITE, side: WHITE, bottom: WHITE, top: roofPaint(mark) },
      ),
    );
  scene.must("a door", made);
}

/** A house's front: its door in the middle, a garage at one end of a long one, and windows everywhere else. */
function house(scene: Scene, s: Stretch, roll: Random): void {
  const f = onWall([...s.start, s.foot], s.yaw);
  edges(scene, f, s);
  roof(scene, f, s);
  const count = Math.max(1, Math.floor(s.length / 116));
  const room = s.length / count;
  const shutters = flat(roll.of(["TEAL", "RED", "WHITE"] as const));
  const middle = Math.floor(count / 2);
  for (let i = 0; i < count; i++) {
    const a = (i + 0.5) * room;
    const [x, y] = place(f, [a, 0, 0]);
    if (scene.keep.some(([kx, ky, far]) => Math.hypot(x - kx, y - ky) < far)) continue;
    const size = s.tall > 200 ? 56 : 46;
    if (s.tall > 130) windowAt(scene, f, a, s.tall > 200 ? 154 : 128, size - (s.tall > 200 ? 0 : 6), shutters, false);
    if (s.tall > 300) windowAt(scene, f, a, 232, size, shutters, false);
    if (room < 100) continue;
    if (i === middle && count > 1) door(scene, f, a, s);
    else if (i === (middle ? 0 : 1) && count > 2)
      scene.put("a garage", [around(f, a, 52, [0, 84], 4, TOON.garage), around(f, a, 57, [84, 90], 7, WHITE)]);
    else windowAt(scene, f, a, 42, size, shutters, true);
  }
  // A chimney, on some.
  if (s.length > 250 && roll() < 0.6)
    scene.detail.push(
      box(f, [s.length * 0.72, s.length * 0.72 + 28], [-50, -26], [s.tall + 10, s.tall + 84], flat("RED")),
      box(f, [s.length * 0.72 - 4, s.length * 0.72 + 32], [-54, -22], [s.tall + 84, s.tall + 92], WHITE),
    );
}

/** A ball, in bands. */
function ball(f: Frame, [a, o, z]: Point, radius: number, paint: Paint, sides = 8, bands = 4) {
  const ring = (i: number) => Math.max(0.5, Math.sin((Math.PI * i) / bands)) * (i % bands ? 1 : 0.5) * radius;
  const high = (i: number) => z - Math.cos((Math.PI * i) / bands) * radius;
  return Array.from({ length: bands }, (_, i) =>
    column(moved(f, a, o), sides, ring(i), ring(i + 1), [high(i), high(i + 1)], paint),
  );
}

/** A tree as children draw it: a trunk, and round clouds of leaves. */
function tree(scene: Scene, f: Frame, roll: Random): void {
  const g = frame(f.at, roll.between(0, 360));
  scene.must("a tree", [
    column(g, 6, 10, 7, [0, 84], TOON.bark),
    ...ball(g, [0, 0, 122], 46, TOON.leaf),
    ...ball(g, [30, 10, 100], 28, TOON.leaf, 7),
    ...ball(g, [-28, -12, 104], 30, TOON.leaf, 7),
  ]);
}

/** A tape as large as a garden shed, on its edge. */
function cassette(scene: Scene, f: Frame): void {
  const face: Paints = { front: TOON.cassette, back: TOON.cassette, side: flat("DARK") };
  scene.must("a cassette", [
    box(f, [-78, 78], [-11, 11], [6, 104], face),
    ...[-52, 52].map((a) => box(f, [a - 12, a + 12], [-18, 18], [0, 8], { side: flat("RED"), top: INK })),
  ]);
}

function floppy(scene: Scene, f: Frame): void {
  scene.must("a floppy disk", [
    box(f, [-60, 60], [-5, 5], [4, 124], { front: TOON.floppy, back: TOON.floppy, side: flat("DARK") }),
    box(f, [-40, 40], [-14, 14], [0, 6], { side: flat("RED"), top: INK }),
  ]);
}

/** An old computer that smiles: its box, the screen, the foot and the keyboard. */
function monitor(scene: Scene, f: Frame): void {
  const cream = flat("CREAM");
  scene.must("a monitor", [
    box(f, [-34, 34], [-26, 20], [0, 12], { side: flat("GREY"), top: INK }),
    solid(
      f,
      [
        ...[-60, 60].flatMap((a) => [12, 112].map((z): Point => [a, 26, z])),
        ...[-42, 42].flatMap((a) => [20, 98].map((z): Point => [a, -40, z])),
      ],
      cream,
    ),
    box(f, [-50, 50], [26, 27], [24, 102], { front: TOON.screen, side: INK }),
    box(f, [-46, 46], [32, 54], [0, 9], { side: INK, top: cream }),
  ]);
}

/** A paddling pool, with a ball beside it. */
function pool(scene: Scene, f: Frame): void {
  scene.must("a pool", [
    column(f, 12, 52, 54, [0, 18], { side: flat("RED"), top: WHITE }),
    column(f, 12, 46, 46, [18, 19], { side: WHITE, top: flat("TEAL") }),
  ]);
  scene.put("a beach ball", ball(f, [66, 20, 13], 13, flat("FROST"), 7));
}

/** The gardens: a picket fence, a hedge where the map ends, and something to remember in each. */
function gardens(scene: Scene, roll: Random): void {
  const BACK = "2";
  for (const s of yardBacks(scene.drawing, BACK)) {
    const g = frame([...s.start, 0], s.yaw);
    const [[x0, y0], [x1, y1]] = [place(g, [0, 0, 0]), place(g, [s.length, -CELL, 0])];
    const [west, south] = [Math.min(x0, x1), Math.min(y0, y1)];
    scene.world.push(block([west, south, 0], [Math.max(x0, x1), Math.max(y0, y1), tallOf(BACK)], TOON.leaf));
  }
  const things = [tree, cassette, tree, floppy, monitor, tree, pool, tree, cassette, tree, floppy, monitor];
  yardsOf(scene.drawing).forEach(({ sides, deep }, i) => {
    for (const s of sides) {
      const f = frame([...s.start, 0], s.yaw);
      scene.masked.push(
        box(f, [0, s.length], [-9, -8], [0, 62], { front: TOON.picket.t, back: TOON.picket.t, side: "NULL" }),
      );
    }
    const [s] = sides;
    if (!s) return;
    const at = place(frame([...s.start, 0], s.yaw), [s.length / 2, (-deep * CELL) / 2 - 4, 0]);
    things[i % things.length]!(scene, frame(at, s.yaw + roll.between(-9, 9)), roll);
  });
  // The houses' sides, which only the gardens show.
  for (const s of stretches(scene.drawing, /[1-9]/, /,/)) {
    const f = onWall([...s.start, s.foot], s.yaw);
    scene.detail.push(
      box(f, [0, s.length], [0, 2.5], [0, 10], { side: flat("GREY"), top: INK }),
      box(f, [0, s.length], [0, 5], [s.tall - 12, s.tall], WHITE),
      box(f, [0, s.length], [0, 5.5], [s.tall - 15, s.tall - 12], INK),
    );
    if (s.length >= 2 * CELL) windowAt(scene, f, s.length / 2, s.tall > 130 ? 84 : 46, 48, WHITE, false);
  }
}

/** A shop: two windows and a door under a striped awning, its name over them, and a flat roof for what it sells. */
function shop(scene: Scene, s: Stretch, name: Paint, front: Paint, [wide, tall]: readonly [number, number]): Frame {
  const f = onWall([...s.start, s.foot], s.yaw);
  const middle = s.length / 2;
  edges(scene, f, s);
  scene.detail.push(
    box(f, [-4, s.length + 4], [-10, 10], [s.tall - 12, s.tall + 12], { side: WHITE, back: "NULL" }),
    box(f, [-4, s.length + 4], [0, 10.6], [s.tall - 15, s.tall - 12], INK),
  );
  scene.must("a shop's name", [around(f, middle, 124, [166, 228], 7, name)]);
  scene.must("a shop's door", [
    box(f, [middle - 36, middle + 36], [0, 20], [0, 6], { side: flat("GREY"), top: WHITE }),
    around(f, middle, 30, [6, 104], 4, TOON.door),
  ]);
  for (const side of [-1, 1])
    scene.must("a shop window", [around(f, middle + side * 104, wide / 2, [14, 14 + tall], 4, front)]);
  const edge = (o: number, z: number): Point[] =>
    [18, s.length - 18].flatMap((a): Point[] => [
      [a, o, z],
      [a, o, z + 3],
    ]);
  const cloth: Paint = { t: TOON.awning.t, scale: 1.5 };
  scene.must("an awning", [
    solid(f, [...edge(0, 150), ...edge(34, 122)], { side: cloth, top: cloth, bottom: WHITE }),
    box(f, [18, s.length - 18], [33, 35], [110, 124], cloth),
  ]);
  return moved(f, middle, -28, s.tall + 12);
}

/** A donut on its edge: dough, icing and sprinkles. `f` is the middle of its foot. */
function donut(scene: Scene, f: Frame): void {
  const [outer, inner, parts, middle] = [62, 22, 14, 64];
  const at = (i: number, r: number): readonly [number, number] => {
    const angle = (2 * Math.PI * i) / parts;
    return [Math.cos(angle) * r, middle + Math.sin(angle) * r];
  };
  const ringOf = (near: number, far: number, out: readonly [number, number], paint: Paint) =>
    Array.from({ length: parts }, (_, i) =>
      slab(f, [at(i, near), at(i + 1, near), at(i + 1, far), at(i, far)], out, paint),
    );
  scene.must("a giant donut", [
    ...ringOf(inner, outer, [-14, 12], flat("DOUGH")),
    ...ringOf(inner + 4, outer - 6, [12, 18], flat("FROST")),
  ]);
  const sprinkles = ["WHITE", "TEAL", "YELLOW", "RED"] as const;
  for (let i = 0; i < 13; i++) {
    const [a, z] = at(i * 1.13, i % 2 ? 36 : 48);
    const colour = sprinkles[i % 4]!;
    const long = i % 3 ? [5, 2] : [2, 5];
    scene.detail.push(
      box(
        f,
        [a - long[0]!, a + long[0]!],
        [18, 20],
        [z - long[1]!, z + long[1]!],
        colour === "YELLOW" ? flat("CREAM") : flat(colour),
      ),
    );
  }
}

/** A joystick, for a giant. */
function joystick(scene: Scene, f: Frame): void {
  scene.must("a giant joystick", [
    box(f, [-58, 58], [-26, 22], [0, 34], { side: flat("DARK"), top: INK }),
    column(f, 8, 20, 14, [34, 42], flat("GREY")),
    column(f, 6, 5, 5, [42, 84], WHITE),
    ...ball(f, [0, 0, 100], 21, flat("RED")),
    column(moved(f, 40, 4), 8, 10, 10, [34, 40], flat("CREAM")),
  ]);
}

/** The house over each garage players climb through: taller than what stands on the shops' roofs across the block. */
const OVER = 4;

/** The passages players climb through are garages whose doors have stuck half way, each with a lamp inside. */
function passages(scene: Scene): void {
  for (const [col, north, south] of [
    [27.5, 11, 17],
    [9.5, 25, 31],
  ] as const) {
    for (const [row, yaw] of [
      [north, 90],
      [south, 270],
    ] as const) {
      const f = onWall(onPlan(scene.drawing, col, row), yaw);
      const half = 1.5 * CELL;
      for (const side of [-1, 1])
        scene.detail.push(box(f, [side * half - 7, side * half + 7], [0, 5], [0, 187], { front: WHITE, side: INK }));
      scene.detail.push(
        box(f, [-half + 7, half - 7], [0, 1], [0, SILL], { front: TOON.garage, side: INK }),
        box(f, [-half - 12, half + 12], [-10, 9], [184, 198], { side: WHITE, back: "NULL" }),
        box(f, [-half - 12, half + 12], [0, 9.6], [181, 184], INK),
      );
      const start = moved(f, -half, 0);
      const length = 2 * half;
      const house = { start: [start.at[0], start.at[1]], yaw, length, mark: String(OVER), foot: 0 } as const;
      roof(scene, start, { ...house, tall: tallOf(String(OVER)), cells: [] }, [true, true]);
      for (const a of [-44, 44]) windowAt(scene, f, a, 226, 52, flat("RED"), false);
    }
    scene.light(onPlan(scene.drawing, col, (north + south) / 2, 150), "255 236 190 120");
  }
}

/** The street with its pavements, lawns beside it, from the portal to the crystal. */
const PATH: Path = {
  route: [
    [35, 7],
    [7, 7],
    [7, 21],
    [31, 21],
    [31, 35],
    [3, 35],
  ],
  street: 8,
  road: { t: TOON.road.t, size: TOON.road.size, scale: 1.5 },
};

const GATE: GateSkin = { stone: flat("CREAM"), wall: wallOf("3"), inside: INK, tall: 256 };

export const suburb: Look = {
  wads: ["halflife.wad", "cs_dust.wad"],
  sky: "td_toon",
  sun: { light: "255 246 226 110", yaw: 250, pitch: -58, sky: "226 230 246 270" },
  bases: {
    low: { top: WHITE, bottom: WHITE, side: flat("TEAL") },
    middle: { top: WHITE, bottom: WHITE, side: flat("RED") },
    rampart: { top: WHITE, bottom: WHITE, side: boards("YELLOW") },
    store: flat("GREY"),
    puddle: "ROAD",
  },
  dress(scene, roll) {
    const { drawing } = scene;
    ground(scene, { way: TOON.grass, path: PATH, yard: TOON.grass, land: TOON.grass });
    bulk(
      scene,
      (mark) => ({ side: wallOf(mark), top: WHITE, bottom: WHITE }),
      { side: WHITE, top: flat("GREY") },
      { over: OVER },
    );
    const from = frame(onPlan(drawing, 35, 7), 180);
    const to = frame(onPlan(drawing, 3, 35), 0);
    scene.keep.push([from.at[0], from.at[1], 230], [to.at[0], to.at[1], 230]);
    signBoard(scene, onWall(onPlan(drawing, 3, 7), 0), 0, 0, 178, [160, 80], WHITE);
    signBoard(scene, onWall(onPlan(drawing, 23, 17), 270), 270, 0, 178, [160, 80], WHITE);
    portal(scene, from, GATE);
    crystal(scene, to, GATE, { side: WHITE, top: flat("CREAM") });
    passages(scene);
    for (const s of stretches(drawing, /[1-9]/, /[.P-]/)) {
      const [col, row] = s.cells[0]!;
      const north = s.yaw === 90 && s.mark === "3";
      if (north && row === 11 && col === 25) donut(scene, shop(scene, s, TOON.donuts, TOON.shop, [112, 88]));
      else if (north && row === 25 && col === 16) joystick(scene, shop(scene, s, TOON.games, TOON.arcade, [56, 100]));
      else house(scene, s, roll);
    }
    gardens(scene, roll);
    enclose(scene, undefined, String(OVER));
  },
};
