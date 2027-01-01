// The Borderworld: a way of bare rock that hangs in space, in three streets, each lower than the one before. Turrets stand on
// islands that float beside it. There is nothing for anything to hide behind, so all of it is in one view: shapes are few
// and plain, and nothing but the way itself is solid.
import {
  CELL,
  type Cell,
  cellsOf,
  centreOf,
  groundAt,
  heightOf,
  isFloor,
  isRamp,
} from "@nostalgia/protocol/towerDefence";
import { drawnAt, tallOf } from "../drawing.ts";
import type { Entity, Point, Solid } from "../mapFile.ts";
import { GATE, GLOW, METAL } from "../ownTextures.ts";
import { roomOf } from "../room.ts";
import {
  coverLevels,
  crystal,
  fences,
  type GateSkin,
  onPlan,
  portal,
  type Scene,
  signBoard,
  skyBox,
  slopes,
} from "../scene.ts";
import {
  arch,
  box,
  column,
  type Frame,
  frame,
  leaning,
  moved,
  onWall,
  type Paint,
  type Paints,
  place,
  type Random,
  rock,
  solid,
} from "../solids.ts";
import type { Look } from "./look.ts";

const ROCK: Paint = { t: "XENO_2W1B", scale: 1.5 };
const GROUND: Paint = { t: "XENO_14A", scale: 2 };
const MOSS: Paint = { t: "XENO_2C1", scale: 1.5 };
const BONE = "XENO_BN1";
const STONE: Paints = { side: ROCK, top: GROUND, bottom: ROCK };
/** How thick the way is, and how deep space is below the map's foot. */
const THICK = 48;
const DEEP = 760;
/** How far from the middle of its square an island reaches. */
const ISLAND = 92;

type Crystals = { t: string; light: string };
const VIOLET: Crystals = { t: "CRYS_1A", light: "170 90 255" };
const AMBER: Crystals = { t: "CRYS_4A", light: "255 140 60" };
const GREEN: Crystals = { t: "CRYS_2A", light: "70 255 170" };

const ring = (sides: number, radius: number, z: number, turn = 0): Point[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = ((i + turn) / sides) * 2 * Math.PI;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
  });

/** A floating piece of rock: flat on top, and a point far below. */
const island = (f: Frame, size: number, deep: number, top: Paint): Solid[] => [
  solid(f, [...ring(7, size, 0), ...ring(7, size * 1.06, -20)], { side: ROCK, top }),
  solid(f, [...ring(7, size * 1.05, -20), ...ring(5, size * 0.5, -deep * 0.55), [size / 12, 4, -deep]], ROCK),
];

/** Crystals that grow out of one spot, each leaning its own way. */
function crystals(f: Frame, count: number, size: number, { t }: Crystals, roll: Random): Solid[] {
  return Array.from({ length: count }, (_, i) => {
    const way = ((i + roll() * 0.6) / count) * 2 * Math.PI;
    const g = moved(f, Math.cos(way) * size * 0.16, Math.sin(way) * size * 0.16, -6);
    const tall = size * (i ? roll.between(0.45, 0.85) : 1);
    const [a, o] = [Math.cos(way), Math.sin(way)].map((part) => part * tall * (i ? 0.42 : 0.12)) as [number, number];
    const thick = tall * 0.1;
    const waist = ring(5, thick * 0.85, tall * 0.78).map(([x, y, z]): Point => [x + a * 0.78, y + o * 0.78, z]);
    return solid(g, [...ring(5, thick, 0), ...waist, [a, o, tall]], { t, scale: 0.6 });
  });
}

/** Every side of the floor with open air beside it: the middle of a square's edge, facing out, at the ground's height. */
function edges({ drawing: { plan, lines } }: Scene): { f: Frame; cell: Cell }[] {
  const ways = [
    [1, 0, 0],
    [0, -1, 90],
    [-1, 0, 180],
    [0, 1, 270],
  ] as const;
  return lines.flatMap((line, row) =>
    [...line].flatMap((_, col) =>
      ways.flatMap(([dx, dy, yaw]) => {
        if (!isFloor(plan, [col, row]) || lines[row + dy]?.[col + dx] !== "_") return [];
        const [x, y] = centreOf(plan, [col, row]);
        const at: Point = [x + (dx * CELL) / 2, y - (dy * CELL) / 2, groundAt(plan, x, y)];
        return [{ f: frame(at, yaw), cell: [col, row] as const }];
      }),
    ),
  );
}

/** The streets and the slopes between them, with teeth of rock underneath and broken edges. */
function bridge(scene: Scene, roll: Random): void {
  const { plan } = scene.drawing;
  const mark = (cell: Cell) => drawnAt(scene.drawing, cell);
  const flat = (cell: Cell) => (isFloor(plan, cell) && !isRamp(plan, cell)) || mark(cell) === "H";
  scene.world.push(...coverLevels(scene, flat, -THICK, 0, STONE));
  slopes(scene, THICK, STONE);
  for (const tall of ["4", "5"])
    scene.world.push(...coverLevels(scene, (cell) => mark(cell) === tall, -THICK * 3, tallOf(tall), STONE));
  for (let row = 1; row < plan.rows; row += 4)
    for (let col = 1; col < plan.cols; col += 4) {
      if (!/[1-9.SEP/-]/.test(mark([col, row]))) continue;
      const level = heightOf(plan, [col, row]) - (isRamp(plan, [col, row]) ? CELL : 0);
      const f = frame(onPlan(scene.drawing, col + 0.5, row + 0.5, level - THICK), roll.between(0, 72));
      scene.detail.push(solid(f, [...ring(5, 142, 12), [0, 0, -roll.between(130, 360)]], ROCK));
    }
  edges(scene).forEach(({ f, cell: [col, row] }, i) => {
    if (scene.keep.some(([x, y, far]) => Math.hypot(x - f.at[0], y - f.at[1]) < far)) return;
    // Every other square a shelf that carries the ground on, and boulders between them.
    const along = roll.between(-16, 16);
    if ((col + row) % 2) {
      const [wide, out] = [roll.between(44, 76), roll.between(18, 52)];
      const top: Point[] = [
        [along - wide, -6, -1],
        [along + wide, -6, -1],
        [along + wide * 0.6, out, -3],
        [along - wide * 0.5, out * 0.9, -3],
      ];
      const foot: Point = [along, -4, -roll.between(70, 130)];
      scene.detail.push(solid(f, [...top, foot], { side: ROCK, top: i % 3 ? GROUND : MOSS }));
    } else if (roll() < 0.45) {
      const size: Point = [roll.between(60, 110), roll.between(44, 76), roll.between(44, 80)];
      const g = { ...moved(f, along, 12, -32), ...turned(f, roll.between(-20, 20)) };
      scene.detail.push(rock(g, size, { side: ROCK, top: roll() < 0.5 ? MOSS : GROUND }, roll));
    }
  });
}
/** The directions of a frame turned a little. */
function turned({ out }: Frame, by: number): Pick<Frame, "along" | "out"> {
  const { along, out: to } = frame([0, 0, 0], (Math.atan2(out[1], out[0]) * 180) / Math.PI + by);
  return { along, out: to };
}

/** The islands turrets stand on: a lit plate shows where. */
function places(scene: Scene, roll: Random): void {
  const { plan } = scene.drawing;
  for (const cell of cellsOf(plan, "+")) {
    const [x, y] = centreOf(plan, cell);
    const at: Point = [x, y, heightOf(plan, cell)];
    const rocks = island(frame(at, roll.between(0, 51)), ISLAND, roll.between(190, 290), MOSS);
    const plate = column(frame(at, 0), 8, 58, 54, [0, 5], {
      side: "TECH_PAN2",
      top: { t: "TECH_LITE3", fit: [64, 64] },
    });
    scene.must("an island", [...rocks, plate]);
    scene.light([x, y, at[2] + 90], "120 255 170 60");
  }
}

/** Ribs of something huge, in pairs that bend over a street. */
function ribs(scene: Scene, col: number, [north, south]: readonly [number, number], level: number): void {
  const spine: readonly (readonly [out: number, z: number, radius: number])[] = [
    [-30, -70, 24],
    [-52, 80, 21],
    [-34, 200, 17],
    [30, 300, 12],
    [118, 362, 3],
  ];
  for (const [row, yaw] of [
    [north, 270],
    [south, 90],
  ] as const) {
    const f = frame(onPlan(scene.drawing, col, row, level), yaw);
    scene.detail.push(
      ...spine.slice(1).map(([out, z, radius], i) => {
        const [o, low, thick] = spine[i]!;
        return leaning(f, 6, [[0, o, low], thick], [[0, out, z], radius], { t: BONE, scale: 1.5 });
      }),
    );
  }
}

/** A ring players step through: it takes them to its twin on the other street. Creatures pass it by. */
function gate(scene: Scene, f: Frame, yaw: number, name: string, twin: string): void {
  const { stones } = arch(
    f,
    { width: 100, spring: 62, thick: 18, top: 140, out: [-14, 12], wall: [0, 1] },
    { t: BONE, scale: 0.75 },
    "NULL",
    8,
  );
  scene.reserve("a gate", stones.map(roomOf));
  scene.detail.push(...stones);
  for (const [a, z] of [
    [-59, 30],
    [59, 30],
    [0, 121],
    [-42, 104],
    [42, 104],
  ] as const)
    scene.detail.push(box(f, [a - 4, a + 4], [10, 14], [z - 6, z + 6], GLOW.green));
  const keys = { classname: "func_illusionary", rendermode: 5, renderamt: 255, skin: -1, zhlt_noclip: 1 };
  const light = { t: GATE.name, fit: [GATE.size, GATE.size] } as const;
  const whirl = box(f, [-50, 50], [-2, -1], [0, 112], { front: light, side: "NULL" });
  scene.entities.push(
    { keys, solids: [whirl] },
    {
      keys: { classname: "trigger_teleport", target: twin },
      solids: [box(f, [-44, 44], [1, 22], [0, 100], "AAATRIGGER")],
    },
    {
      keys: {
        classname: "info_teleport_destination",
        targetname: name,
        origin: place(f, [0, 120, 2]).map(Math.round).join(" "),
        angles: `0 ${yaw} 0`,
      },
    },
  );
  scene.light(place(f, [0, 50, 90]), "70 255 170 90");
}

/** Light that pours off an island into the deep. */
function fall(f: Frame, wide: number, [low, high]: readonly [number, number]): Entity {
  const sheet = box(f, [-wide / 2, wide / 2], [0, 1], [low, high], "SCROLLXEN3");
  return {
    keys: {
      classname: "func_conveyor",
      spawnflags: 2,
      speed: 90,
      rendermode: 5,
      renderamt: 190,
      zhlt_noclip: 1,
    },
    // The engine moves a texture along its first direction only: here that is down.
    solids: [sheet.map((side) => ({ ...side, u: side.v, v: side.u, scale: [1.5, 1.5] as const }))],
  };
}

/** The game's own growths, at the size they are: it leaves a model's scale alone. */
const MODELS = {
  tree: "models/tree.mdl",
  lamp: "models/light.mdl",
  fungus: "models/fungus(small).mdl",
  giant: "models/fungus(large).mdl",
} as const;
type Model = keyof typeof MODELS;

/** What floats around it all: how large it is, its crystals, and what stands beside them. */
const FAR: readonly (readonly [col: number, row: number, z: number, size: number, grows: Crystals, beside?: Model])[] =
  [
    [-2.5, -2, 250, 150, VIOLET],
    [10, -3.6, 330, 120, AMBER],
    [22, -3, 210, 170, GREEN, "tree"],
    [35, -3.6, 380, 130, VIOLET, "giant"],
    [50, 0, 300, 170, AMBER, "giant"],
    [50.5, 34, 190, 150, VIOLET, "tree"],
    [44, 41, -40, 140, AMBER],
    [27, 41.4, 150, 130, VIOLET, "giant"],
    [14, 41.2, 60, 160, AMBER, "tree"],
    [-2.8, 38, 180, 160, GREEN],
    [-2.8, 19, 120, 170, AMBER, "tree"],
    [6, 18.7, -90, 120, VIOLET],
    [30, 18.6, -140, 110, AMBER],
  ];

function around(scene: Scene, roll: Random): void {
  const { drawing } = scene;
  for (const [col, row, z, size, grows, beside] of FAR) {
    const f = frame(onPlan(drawing, col, row, z), roll.between(0, 51));
    const spot = beside ? moved(f, size * 0.4, 0) : f;
    scene.must("a far island", [
      ...island(f, size, size * roll.between(1.7, 2.4), MOSS),
      ...crystals(spot, 5, size * (beside ? 0.8 : 1.15), grows, roll),
    ]);
    if (beside) scene.model(MODELS[beside], place(f, [-size * 0.3, 0, 0]), roll.between(0, 360));
    scene.light(place(f, [0, 0, size]), `${grows.light} 200`);
  }
  // The garden between the streets, which both gates look over.
  const heart = frame(onPlan(drawing, 21.5, 19, 20), 12);
  scene.must("the garden", [
    ...island(heart, 146, 420, MOSS),
    ...crystals(moved(heart, -40, 10), 7, 270, VIOLET, roll),
  ]);
  scene.model(MODELS.tree, place(heart, [90, 50, 0]), 40);
  scene.model(MODELS.lamp, place(heart, [60, -70, 0]), 200);
  scene.light(place(heart, [0, 0, 240]), `${VIOLET.light} 320`);
  scene.entities.push(
    fall(moved(heart, 0, 144), 120, [-DEEP, -24]),
    fall(moved(frame(onPlan(drawing, 22, -3, 210), 270), 0, 172), 110, [-DEEP, -24]),
    fall(moved(frame(onPlan(drawing, -2.8, 19, 120), 0), 0, 170), 130, [-DEEP, -24]),
  );
}

/** What grows along the way: crystals at its edges, and the lamps of this world. */
function growth(scene: Scene, roll: Random): void {
  const { drawing } = scene;
  const at = (col: number, row: number) => {
    const [x, y] = onPlan(drawing, col, row);
    return onPlan(drawing, col, row, groundAt(drawing.plan, x, y));
  };
  const clusters: readonly (readonly [number, number, number, Crystals])[] = [
    [10, 5.2, 120, VIOLET],
    [22.4, 5.2, 90, AMBER],
    [34, 5.2, 130, VIOLET],
    [13.2, 12.8, 100, AMBER],
    [29.4, 12.8, 120, GREEN],
    [43.4, 5.8, 150, AMBER],
    [36.3, 16.6, 120, VIOLET],
    [43.7, 21, 110, GREEN],
    [43.5, 32.5, 150, VIOLET],
    [13, 25.3, 110, VIOLET],
    [29.5, 25.3, 90, AMBER],
    [10, 32.8, 130, AMBER],
    [22, 32.8, 100, GREEN],
    [35, 32.8, 120, VIOLET],
  ];
  for (const [col, row, size, grows] of clusters) {
    const f = frame(at(col, row), roll.between(0, 360));
    if (scene.put("crystals", crystals(f, 4, size, grows, roll)))
      scene.light(place(f, [0, 0, size]), `${grows.light} 130`);
  }
  for (const [col, row] of [
    [7, 12.6],
    [18.6, 5.4],
    [25, 12.6],
    [37.6, 5.4],
    [43.5, 18],
    [36.5, 20.6],
    [39, 32.5],
    [25.6, 32.5],
    [17.4, 32.5],
    [7, 25.5],
  ] as const) {
    scene.model(MODELS.lamp, at(col, row), roll.between(0, 360));
    const [x, y, z] = at(col, row);
    scene.light([x, y, z + 90], "255 196 110 110");
  }
  for (const [col, row] of [
    [16.4, 12.6],
    [28.4, 5.4],
    [43.5, 26.6],
    [8.6, 25.5],
    [32.4, 32.5],
  ] as const)
    scene.model(MODELS.fungus, at(col, row), roll.between(0, 360));
}

/** Peaks on the rocks at the streets' ends, which would be plain boxes without them. */
function peaks(scene: Scene, roll: Random): void {
  const { drawing } = scene;
  const ends = [
    { col: 1.5, rows: [5, 13], level: 128, tall: 320 },
    { col: 1.5, rows: [25, 33], level: 0, tall: 320 },
    { col: 45.5, rows: [6, 12], level: 128, tall: 384 },
  ] as const;
  for (const { col, rows, level, tall } of ends) {
    const [from, to] = rows;
    const count = 3;
    for (let i = 0; i < count; i++) {
      const row = from + ((i + 0.5) / count) * (to - from);
      const f = frame(onPlan(drawing, col + roll.between(-0.2, 0.2), row, level + tall - 30), roll.between(-12, 12));
      const size: Point = [roll.between(150, 200), roll.between(170, 210), roll.between(90, 230)];
      scene.detail.push(rock(f, size, { side: ROCK, top: MOSS }, roll));
    }
    // And shoulders that lean on their sides.
    for (const row of [from, to])
      for (const [up, size] of [
        [-150, 300],
        [90, 190],
      ] as const) {
        const f = frame(onPlan(drawing, col, row, level + up), roll.between(-10, 10));
        scene.detail.push(rock(f, [size * 0.5, 170, size], { side: ROCK, top: MOSS }, roll));
      }
  }
}

const ARCH: GateSkin = { stone: { t: "XENO_6W1", scale: 1 }, wall: ROCK, inside: "BLACK", tall: 320 };

export const xen: Look = {
  wads: ["xeno.wad"],
  sky: "neb7",
  sun: { light: "236 214 255 210", yaw: 235, pitch: -52, sky: "150 142 210 260" },
  bases: {
    low: { top: METAL.steel, bottom: "BLACK", side: "TECH_GEN4" },
    middle: { top: METAL.steel, bottom: "BLACK", side: "TECH_GEN5" },
    rampart: { top: METAL.steel, bottom: "BLACK", side: "TECH_W4" },
    store: "TECH_GEN4",
    puddle: "STONE",
  },
  dress(scene, roll) {
    const { drawing } = scene;
    scene.airy = true;
    const from = frame(onPlan(drawing, 3, 9, 128), 0);
    const to = frame(onPlan(drawing, 3, 29), 0);
    const high = onPlan(drawing, 21, 13, 128);
    const low = onPlan(drawing, 21, 25);
    scene.keep.push([high[0], high[1], 110], [low[0], low[1], 110]);
    signBoard(scene, onWall(onPlan(drawing, 44, 9, 128), 180), 180, 0, 204, [256, 128], BONE);
    bridge(scene, roll);
    places(scene, roll);
    portal(scene, from, ARCH);
    crystal(scene, to, ARCH, { side: BONE, top: BONE });
    gate(scene, frame(high, 90), 90, "td_gate_high", "td_gate_low");
    gate(scene, frame(low, 270), 270, "td_gate_low", "td_gate_high");
    for (const col of [16, 28]) ribs(scene, col, [5, 13], 128);
    for (const col of [15, 31.4]) ribs(scene, col, [25, 33], 0);
    growth(scene, roll);
    around(scene, roll);
    peaks(scene, roll);
    skyBox(scene, DEEP);
    fences(scene);
  },
};
