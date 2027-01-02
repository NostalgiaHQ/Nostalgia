// A temple in the jungle: the way winds once around a great pyramid, from a gate high up down three broad stairs to the
// crystal at its foot. Grey stone with moss at the ground, carved reliefs, stone faces, fire bowls and bushes.
import { CELL, type Cell, heightOf } from "@nostalgia/protocol/towerDefence";
import { sillOf } from "../arena.ts";
import { drawnAt, roofOf, type Stretch, stretches, tallOf, yardBacks, yardsOf } from "../drawing.ts";
import { brazier, bush, jungleTree, palmTree, vines } from "../kit.ts";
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
  place,
  type Random,
  rock,
  slab,
  solid,
} from "../solids.ts";
import type { Look } from "./look.ts";

const WALL = "-0AzWll";
const MOSSY = "-0AzMoss";
const STONE = "AzGrnd";
const TRIM: Paint = "AzTrim";
const CARVED = ["AzStatA", "AzStatB", "AzStatC"] as const;
const DIRT = "-0AzDirt";
const IVY: Paint = { t: "{cxivyb", fit: [128, 128] };
/** The moss grows this high from the ground: the texture's own height. */
const MOSS = 128;
/** How much of a wall's top its carved band takes. */
const BAND = 32;
/** The pyramid's top: from no street does one see another over it. */
const CUT_AT = 960;
/** How high the levels are between the stairs, from the gate down. */
const [TOP, UPPER, LOWER] = [384, 256, 128];

/** A carved picture on a block of stone that stands out of the wall: a frame of four pieces would cost four times as much. */
function relief(scene: Scene, f: Frame, a: number, z: number, size: number, roll: Random): boolean {
  const [half, rim] = [size / 2, size / 2 + 8];
  return scene.put("a relief", [
    box(f, [a - rim, a + rim], [0, 6], [z - rim, z + rim], STONE),
    box(f, [a - half, a + half], [6, 8], [z - half, z + half], {
      front: { t: roll.of(CARVED), fit: [128, 128] },
      side: "NULL",
    }),
  ]);
}

/** A closed doorway, narrower at its top, with a carved lintel. */
function doorway(scene: Scene, f: Frame, a: number): boolean {
  const jamb = (side: number) => {
    const at = (x: number) => a + side * x;
    return slab(
      f,
      [
        [at(34), 0],
        [at(56), 0],
        [at(44), 118],
        [at(26), 118],
      ],
      [0, 14],
      STONE,
    );
  };
  return scene.put("a doorway", [
    jamb(-1),
    jamb(1),
    box(f, [a - 58, a + 58], [0, 18], [118, 142], { front: { t: "AzTrim", fit: [192, 32] }, side: STONE }),
    box(f, [a - 30, a + 30], [0, 2], [0, 118], "BLACK"),
    box(f, [a - 44, a + 44], [14, 30], [0, 8], STONE),
  ]);
}

/** A stone face that stares over the way: a brow, deep eyes, a broad nose and bared teeth. */
function face(scene: Scene, f: Frame, a: number, z: number, size: number): boolean {
  const u = size / 16;
  const part = (x0: number, x1: number, out: number, z0: number, z1: number, paint: Paint = STONE) =>
    box(f, [a + x0 * u, a + x1 * u], [0, out * u], [z + z0 * u, z + z1 * u], paint);
  return scene.put("a stone face", [
    part(-8, 8, 1, -9, 8, WALL),
    // A crown of feathers over the brow.
    ...[-6.4, -3.2, 0, 3.2, 6.4].map((x) =>
      slab(
        f,
        [
          [a + (x - 1.4) * u, z + 8 * u],
          [a + (x + 1.4) * u, z + 8 * u],
          [a + (x * 1.18 + 1) * u, z + (12.6 - Math.abs(x) * 0.3) * u],
          [a + (x * 1.18 - 1) * u, z + (12.6 - Math.abs(x) * 0.3) * u],
        ],
        [0, 1.6 * u],
        STONE,
      ),
    ),
    part(-7, 7, 3.2, 4.6, 7.4),
    ...[-1, 1].flatMap((side) => [
      part(Math.min(side * 2, side * 6.4), Math.max(side * 2, side * 6.4), 1.4, 1, 4.6, "BLACK"),
      part(Math.min(side * 3.3, side * 5.1), Math.max(side * 3.3, side * 5.1), 1.9, 2, 3.8, "~TD_GREEN"),
      part(Math.min(side * 7, side * 9.4), Math.max(side * 7, side * 9.4), 2, -4, 3),
    ]),
    solid(
      f,
      [-1, 1].flatMap((side): Point[] => [
        [a + side * 1.1 * u, 0, z + 4.6 * u],
        [a + side * 1.1 * u, 2.4 * u, z + 4.6 * u],
        [a + side * 2.2 * u, 0, z - 2.4 * u],
        [a + side * 2.2 * u, 4.4 * u, z - 2.4 * u],
      ]),
      STONE,
    ),
    part(-5.6, 5.6, 1.4, -6.6, -3.4, "BLACK"),
    ...[-4.4, -1.5, 1.5, 4.4].map((x) => part(x - 1, x + 1, 2.2, -5.2, -3.4, "SandCCrete")),
    part(-6.4, 6.4, 2.8, -9, -6.6),
  ]);
}

/** A wall of the temple: a sloping foot, a carved band at its top, and between flat pillars what the roll brings. */
function front(scene: Scene, s: Stretch, roll: Random, yard = false): void {
  const f = onWall([...s.start, s.foot], s.yaw);
  const { length, tall } = s;
  scene.detail.push(
    box(f, [-3, length + 3], [0, 8], [tall - BAND, tall], { front: TRIM, side: STONE }),
    box(f, [-5, length + 5], [-8, 12], [tall, tall + 8], { side: STONE, back: "NULL", bottom: "NULL" }),
  );
  // Moss at every other wall's foot, drawn over its stones, which the texture goes on with.
  if (yard || roll() < 0.6) scene.detail.push(box(f, [0, length], [0, 1.5], [0, MOSS], { front: MOSSY, side: "NULL" }));
  const count = Math.max(1, Math.round(length / 176));
  const room = length / count;
  const free = (a: number) => {
    const [x, y] = place(f, [a, 0, 0]);
    return !scene.keep.some(([kx, ky, far]) => Math.hypot(x - kx, y - ky) < far);
  };
  const pillar = (a: number) =>
    scene.put("a pillar", [
      box(f, [a - 15, a + 15], [0, 14], [0, 22], STONE),
      box(f, [a - 11, a + 11], [0, 9], [22, tall - BAND - 14], WALL),
      box(f, [a - 15, a + 15], [0, 13], [tall - BAND - 14, tall - BAND], STONE),
    ]);
  if (!yard) for (let i = 1; i < count; i++) if (free(i * room)) pillar(i * room);
  for (let i = 0; i < count; i++) {
    const a = (i + 0.5) * room;
    if (!free(a)) continue;
    const kind = roll();
    const middle = Math.min(tall - BAND - 76, 150);
    if (room < 110) {
      if (tall > 200) relief(scene, f, a, middle, Math.min(64, room - 30), roll);
      continue;
    }
    if (kind < 0.24 && !yard) doorway(scene, f, a);
    else if (kind < 0.62) relief(scene, f, a, middle, 104, roll);
    else if (kind < 0.8 && tall > 230 && !yard) face(scene, f, a, 124, 116);
    else if (kind < 0.9) for (const x of [-34, 34]) relief(scene, f, a + x, middle + 12, 48, roll);
    if (roll() < 0.5)
      vines(scene, f, a + roll.between(-40, 40), tall + 8, roll.between(84, 128), roll.between(84, 128), IVY);
  }
}

/** Carved bands along the pyramid's upper steps, and the stairs up its face to the temple on its top. */
function pyramid(scene: Scene): void {
  const { drawing } = scene;
  for (const [solidMark, open] of [
    [/4/, /[23]/],
    [/6/, /4/],
    [/8/, /6/],
  ] as const)
    for (const s of stretches(drawing, solidMark, open)) {
      const f = onWall([...s.start, s.foot + s.tall], s.yaw);
      scene.detail.push(box(f, [-4, s.length + 4], [0, 7], [-BAND, 0], { front: TRIM, side: STONE }));
    }
  // Each step is as deep as it is high, so the stairs lie on all their edges.
  const stairs = (f: Frame, wide: number, rise: number) => {
    const count = 16;
    const each = rise / count;
    for (let i = 0; i < count; i++)
      scene.detail.push(
        box(f, [-wide / 2, wide / 2], [-(i + 1) * each - each, -i * each], [i * each, (i + 1) * each], {
          side: STONE,
          back: "NULL",
          bottom: "NULL",
        }),
      );
    for (const side of [-1, 1]) {
      const [a0, a1] = [side * (wide / 2), side * (wide / 2 + 22)].toSorted((a, b) => a - b) as [number, number];
      // Down to the steps' inner corners, so that nothing is open under the stairs.
      const edge: readonly (readonly [number, number])[] = [
        [12, 0],
        [12, 22],
        [-rise, rise + 22],
        [-rise, rise - 2 * CELL],
        [-2 * CELL, 0],
      ];
      scene.detail.push(
        solid(
          f,
          edge.flatMap(([o, z]): Point[] => [
            [a0, o, z],
            [a1, o, z],
          ]),
          { side: WALL, top: STONE },
        ),
      );
    }
  };
  stairs(frame(onPlan(drawing, 11, 20, roofOf(drawing, [11, 20])), 180), 224, 3 * 2 * CELL);
  stairs(frame(onPlan(drawing, 19, 11, roofOf(drawing, [18, 11])), 90), 192, 3 * 2 * CELL);
  // The temple: a dark house with three doors to the west and north, and a comb of stone on its roof.
  const high = roofOf(drawing, [20, 20]);
  const t = frame(onPlan(drawing, 21, 20, high), 180);
  const [deep, wide] = [150, 200];
  scene.detail.push(
    box(t, [-wide, wide], [-deep, deep - 60], [0, 92], { side: WALL, top: STONE }),
    box(t, [-wide - 10, wide + 10], [-deep - 10, deep - 50], [92, 116], { side: TRIM, top: STONE, bottom: STONE }),
    box(t, [-wide + 40, wide - 40], [-40, -10], [116, 172], { side: { t: "AzStatB", fit: [384, 128] }, top: STONE }),
    ...[-110, 0, 110].map((a) => box(t, [a - 26, a + 26], [deep - 60, deep - 58], [0, 70], "BLACK")),
  );
}

/** Bushes around a place. */
function greenery(scene: Scene, f: Frame, spots: readonly (readonly [a: number, o: number])[], roll: Random): void {
  for (const [a, o] of spots) bush(scene, place(f, [a, o, 0]), roll.between(0, 360));
}

/** An idol on a stepped foot: a squat figure with a broad head, holding a bowl of fire. */
function idol(scene: Scene, f: Frame, a: number, o: number): void {
  const g = moved(f, a, o);
  scene.must("an idol", [
    box(g, [-44, 44], [-34, 40], [0, 14], STONE),
    box(g, [-36, 36], [-26, 30], [14, 28], { front: { t: "AzTrim", fit: [192, 32] }, side: STONE }),
    box(g, [-26, 26], [-18, 16], [28, 74], WALL),
    box(g, [-34, -24], [-12, 22], [40, 78], STONE),
    box(g, [24, 34], [-12, 22], [40, 78], STONE),
    box(g, [-30, 30], [-20, 18], [78, 122], { front: { t: "AzStatC", fit: [128, 128] }, side: STONE }),
    box(g, [-38, 38], [-24, 20], [122, 136], STONE),
    slab(
      g,
      [
        [-34, 136],
        [34, 136],
        [22, 164],
        [-22, 164],
      ],
      [-14, 8],
      STONE,
    ),
    box(g, [-16, -6], [18, 19], [100, 108], "~TD_GREEN"),
    box(g, [6, 16], [18, 19], [100, 108], "~TD_GREEN"),
  ]);
}

/** Two broken columns, one of them fallen. */
function ruin(scene: Scene, f: Frame, a: number, o: number, roll: Random): void {
  const g = moved(f, a, o);
  scene.put("a column", [
    box(g, [-24, 24], [-24, 24], [0, 12], STONE),
    column(g, 8, 17, 16, [12, 104], WALL),
    column(moved(g, 2, 1), 8, 16, 12, [104, 118], STONE),
  ]);
  const lying = moved(g, 74, 6);
  scene.put("a fallen column", [
    solid(
      lying,
      Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * 2 * Math.PI).flatMap((angle): Point[] =>
        [-34, 34].map((along): Point => [along, Math.cos(angle) * 16, 15 + Math.sin(angle) * 16]),
      ),
      WALL,
    ),
  ]);
  scene.put("a rock", [rock(frame(place(g, [-46, 20, -2]), roll() * 90), [34, 28, 20], STONE, roll)]);
}

/** The jungle's clearings beside the way, closed by a wall behind: an idol, a ruin or a palm, and bushes. */
function yards(scene: Scene, roll: Random): void {
  const backs = yardBacks(scene.drawing, "4");
  for (const s of backs) {
    const f = frame([...s.start, 0], s.yaw);
    const [[x0, y0], [x1, y1]] = [place(f, [0, 0, 0]), place(f, [s.length, -CELL, 0])];
    const at = (z: number, x: number, y: number): Point => [x, y, z];
    const wall = (low: number, high: number, side: Paint) =>
      block(at(low, Math.min(x0, x1), Math.min(y0, y1)), at(high, Math.max(x0, x1), Math.max(y0, y1)), {
        side,
        top: STONE,
      });
    scene.world.push(wall(s.foot, s.foot + MOSS, MOSSY), wall(s.foot + MOSS, s.foot + tallOf("4"), WALL));
  }
  yardsOf(scene.drawing).forEach(({ sides, deep }, i) => {
    for (const s of sides) {
      const f = frame([...s.start, s.foot], s.yaw);
      scene.detail.push(box(f, [0, s.length], [-16, -2], [0, 22], { side: MOSSY, top: STONE }));
      for (const a of [10, s.length - 10])
        scene.put("a post", [
          box(f, [a - 10, a + 10], [-19, 1], [0, 40], WALL),
          box(f, [a - 13, a + 13], [-22, 4], [40, 48], STONE),
        ]);
    }
    const [s] = sides;
    if (!s) return;
    const f = frame([...s.start, s.foot], s.yaw);
    const middle = s.length / 2;
    const back = (-deep * CELL) / 2;
    if (i % 3 === 0) {
      idol(scene, f, middle, back - 14);
      greenery(
        scene,
        f,
        [
          [middle - 92, back],
          [middle + 92, back - 20],
          [middle - 130, -52],
          [middle + 136, -56],
        ],
        roll,
      );
    } else if (i % 3 === 1) {
      palmTree(scene, place(f, [middle - 70, back, 0]), "low", roll.between(0, 360));
      ruin(scene, f, middle + 62, back, roll);
      greenery(
        scene,
        f,
        [
          [middle + 20, -48],
          [middle - 140, back - 30],
          [middle + 150, -50],
        ],
        roll,
      );
    } else {
      ruin(scene, f, middle - 120, back - 10, roll);
      palmTree(scene, place(f, [middle + 96, back, 0]), "low", roll.between(0, 360));
      greenery(
        scene,
        f,
        [
          [middle - 20, -50],
          [middle + 20, back - 40],
          [middle - 150, -46],
        ],
        roll,
      );
    }
  });
}

/** Fire bowls and sloping side walls at each stair: nothing can be built there, so they take no one's place. */
function stairways(scene: Scene): void {
  const bowl = (col: number, row: number) => {
    const cell: Cell = [Math.floor(col), Math.floor(row)];
    brazier(scene, onPlan(scene.drawing, col, row, heightOf(scene.drawing.plan, cell)), STONE, 60);
  };
  for (const [col, row] of [
    [18.6, 3.45],
    [18.6, 10.55],
    [23.4, 3.45],
    [23.4, 10.55],
    [31.45, 17.6],
    [38.55, 17.6],
    [31.45, 22.4],
    [38.55, 22.4],
    [22.4, 29.45],
    [22.4, 36.55],
    [17.6, 29.45],
    [17.6, 36.55],
  ] as const)
    bowl(col, row);
  /** From the top of a stair on one side: `f` looks down it, its middle on the wall's line. */
  const cheek = (f: Frame, side: 1 | -1) => {
    const [a0, a1] = [0, side * 20].toSorted((a, b) => a - b) as [number, number];
    scene.detail.push(
      solid(
        f,
        (
          [
            [0, -4],
            [0, 26],
            [256, -102],
            [256, -128],
          ] as const
        ).flatMap(([o, z]): Point[] => [
          [a0, o, z],
          [a1, o, z],
        ]),
        { side: WALL, top: STONE },
      ),
    );
  };
  const { drawing } = scene;
  // Looking east, `along` goes north; looking south, east; looking west, south.
  cheek(frame(onPlan(drawing, 19, 3, TOP), 0), -1);
  cheek(frame(onPlan(drawing, 19, 11, TOP), 0), 1);
  cheek(frame(onPlan(drawing, 31, 18, UPPER), 270), 1);
  cheek(frame(onPlan(drawing, 39, 18, UPPER), 270), -1);
  cheek(frame(onPlan(drawing, 22, 29, LOWER), 180), 1);
  cheek(frame(onPlan(drawing, 22, 37, LOWER), 180), -1);
}

/** Low fire bowls along the secret way through the pyramid, which is pitch dark without them. */
function passage(scene: Scene): void {
  const { plan } = scene.drawing;
  for (const [col, row] of [
    [24.35, 13.5],
    [26.65, 18.4],
    [24.35, 23.5],
  ] as const)
    brazier(scene, onPlan(scene.drawing, col, row, sillOf(plan, [Math.floor(col), Math.floor(row)])), STONE, 34);
}

/** The jungle outside, on the temple's outer walls. */
function jungle(scene: Scene, roll: Random): void {
  const { drawing } = scene;
  const { cols, rows } = drawing.plan;
  const stand = (col: number, row: number) => {
    const cell: Cell = [Math.floor(col), Math.floor(row)];
    if (!/[1-9]/.test(drawnAt(drawing, cell))) return;
    jungleTree(scene, onPlan(drawing, col, row, roofOf(drawing, cell) - 30), roll.between(0, 360), {
      t: "cxloga",
      scale: 0.5,
    });
  };
  for (let row = 2; row < rows; row += 5) {
    stand(1.1, row + roll.between(-1, 1));
    stand(cols - 1.1, row + roll.between(-1, 1));
  }
  for (let col = 4; col < cols - 2; col += 5) {
    stand(col + roll.between(-1, 1), 1.1);
    stand(col + roll.between(-1, 1), rows - 1.1);
  }
}

/** Once around the pyramid. */
const PATH: Path = {
  route: [
    [7, 29],
    [7, 7],
    [35, 7],
    [35, 33],
    [11, 33],
  ],
  street: 8,
  road: { t: "AzRoad", size: 256, scale: 1.25 },
};

const GATE: GateSkin = { stone: STONE, wall: WALL, inside: "BLACK", tall: 320 };

export const aztec: Look = {
  wads: ["de_aztec.wad", "chateau.wad", "cs_dust.wad", "halflife.wad"],
  sky: "morningdew",
  sun: { light: "255 206 150 190", yaw: 320, pitch: -44, sky: "176 170 190 180" },
  bases: {
    low: { top: STONE, bottom: STONE, side: "AzStatA" },
    middle: { top: STONE, bottom: STONE, side: "AzStatB" },
    rampart: { top: STONE, bottom: STONE, side: WALL },
    store: STONE,
    puddle: "MUD",
  },
  dress(scene, roll) {
    const { drawing } = scene;
    ground(scene, {
      way: DIRT,
      path: PATH,
      yard: "AzGrass",
      land: { top: "AzGrass", side: WALL },
      stairs: { tread: STONE, riser: { t: "AzTrim", scale: 0.5 } },
    });
    const around = (cell: Cell) => {
      // Over the secret way the pyramid is as high as beside it.
      for (let col = cell[0]; col < 31; col++)
        if (/[1-9]/.test(drawnAt(drawing, [col, cell[1]]))) return roofOf(drawing, [col, cell[1]]);
      throw new Error("no pyramid over the passage");
    };
    bulk(
      scene,
      () => ({ side: WALL, top: STONE, bottom: STONE }),
      { side: WALL, top: STONE },
      { over: around, tops: true },
    );
    const from = frame(onPlan(drawing, 7, 29, TOP), 90);
    const to = frame(onPlan(drawing, 11, 33), 0);
    scene.keep.push([from.at[0], from.at[1], 260], [to.at[0], to.at[1], 260]);
    signBoard(scene, onWall(onPlan(drawing, 24, 3, UPPER), 270), 270, 192, 206, [192, 96], "cxwoodm");
    signBoard(scene, onWall(onPlan(drawing, 39, 22, LOWER), 180), 180, 104, 160, [160, 80], "cxwoodm");
    portal(scene, from, GATE);
    crystal(scene, to, { ...GATE, inside: WALL }, { side: "AzStatA", top: STONE });
    stairways(scene);
    passage(scene);
    for (const s of stretches(drawing, /[1-9]/, /[.P-]/)) front(scene, s, roll);
    yards(scene, roll);
    for (const s of [...stretches(drawing, /[1-9]/, /,/), ...yardBacks(drawing, "4")]) front(scene, s, roll, true);
    pyramid(scene);
    jungle(scene, roll);
    scene.cuts.push(CUT_AT);
    enclose(scene, () => true);
  },
};
