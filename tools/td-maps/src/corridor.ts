// Turns a floor plan into a map: an old test tunnel in concrete and steel. The floor's tiles are the build grid. Creatures
// come from a red-lit end and head for a green-lit one. Beside the tunnel is a sealed store with one of each turret base;
// the server's plugin copies them onto the floor, and reads the plan from the map's "td_grid" entity.
import { type Box, type Entity, type Point, type Skin } from "./mapFile.ts";
import {
  type Cell,
  CELL,
  cellsOf,
  centreOf,
  corner,
  isFloor,
  markAt,
  type Plan,
  rectangles,
} from "@nostalgia/protocol/towerDefence";

const HEIGHT = 288;
const THICK = 16;
/** Where a wall's heavy footing ends, and the opening in a climbable wall, from its sill to its lintel. */
const FOOTING = 128;
const SILL = 80;
const LINTEL = 208;
const BEAM = 32;

const LOOK = {
  floor: "CRETE4_FLR03",
  clear: "CRETE2_FLR03",
  footing: "C1A4_SILO1",
  wall: "CRETE2_WALL01",
  ceiling: "CRETE3_CEIL01",
  beam: "GENERIC028",
  sill: "ELEV1_FLR",
  lamp: "+0~WHITE",
  creatures: "+0~GENERIC86R",
  home: "+0~GENERIC86B",
  rung: "DRKMTLT_BORD10",
} as const;

/** The turret bases' heights. A player can jump onto the first, a "super" creature over the first two. */
export const BASES = { td_base1: 32, td_base2: 56, td_rampart: 96 } as const;
const BASE_SKINS: Record<keyof typeof BASES, Skin> = {
  td_base1: { top: LOOK.sill, bottom: LOOK.sill, side: "DRKMTLT_WALL08" },
  td_base2: { top: LOOK.sill, bottom: LOOK.sill, side: "DRKMTLT_WALL07" },
  td_rampart: { top: LOOK.sill, bottom: LOOK.sill, side: "GENERIC028" },
};

type Rect = { col: number; row: number; cols: number; rows: number };

function slab(plan: Plan, { col, row, cols, rows }: Rect, low: number, high: number, skin: Skin): Box {
  const [x, y] = corner(plan);
  return {
    from: [x + col * CELL, y - (row + rows) * CELL, low],
    to: [x + (col + cols) * CELL, y - row * CELL, high],
    skin,
  };
}

const around = ([col, row]: Cell): Cell[] =>
  [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy): Cell => [col + dx, row + dy]));

function shell(plan: Plan): Box[] {
  const open = (cell: Cell) => markAt(plan, cell) !== "#";
  const wall = (cell: Cell) => !open(cell) && around(cell).some(open);
  const sill = (cell: Cell) => markAt(plan, cell) === "w";
  const clear = (cell: Cell) => "-SE".includes(markAt(plan, cell));
  const tiles = (cell: Cell) => isFloor(plan, cell) && !clear(cell);
  const each = (test: (cell: Cell) => boolean, low: number, high: number, skin: Skin) =>
    rectangles(plan, test).map((rect) => slab(plan, rect, low, high, skin));
  return [
    ...each(tiles, -THICK, 0, LOOK.floor),
    ...each(clear, -THICK, 0, LOOK.clear),
    ...each((cell) => open(cell) && !sill(cell), HEIGHT, HEIGHT + THICK, LOOK.ceiling),
    ...each(wall, -THICK, FOOTING, LOOK.footing),
    ...each(wall, FOOTING, HEIGHT + THICK, LOOK.wall),
    ...each(sill, -THICK, SILL, { top: LOOK.sill, bottom: LOOK.sill, side: LOOK.footing }),
    ...each(sill, LINTEL, HEIGHT + THICK, LOOK.wall),
  ];
}

/** Lamps in the ceiling over every fourth square, with a light under each: red where creatures come in, green at home. */
function lamps(plan: Plan): { boxes: Box[]; lights: Entity[] } {
  const boxes: Box[] = [];
  const lights: Entity[] = [];
  const ends = { S: cellsOf(plan, "S"), E: cellsOf(plan, "E") };
  const near = ([col, row]: Cell, cells: Cell[]) => cells.some(([c, r]) => Math.hypot(c - col, r - row) < 4.5);
  for (let row = 2; row < plan.rows; row += 4)
    for (let col = 3; col < plan.cols; col += 4) {
      const cell: Cell = [col, row];
      if (!isFloor(plan, cell)) continue;
      const [x, y] = centreOf(plan, cell);
      const end = near(cell, ends.S) ? "S" : near(cell, ends.E) ? "E" : undefined;
      const lamp = end === "S" ? LOOK.creatures : end === "E" ? LOOK.home : LOOK.lamp;
      boxes.push({ from: [x - 32, y - 16, HEIGHT - 4], to: [x + 32, y + 16, HEIGHT], skin: lamp });
      const colour = end === "S" ? "255 70 50 300" : end === "E" ? "80 255 170 270" : "255 236 205 260";
      lights.push({ keys: { classname: "light", origin: `${x} ${y} ${HEIGHT - 24}`, _light: colour } });
    }
  return { boxes, lights };
}

/** Steel beams across the tunnel, above anyone's head, so its length reads at a glance. */
function beams(plan: Plan): Box[] {
  const boxes: Box[] = [];
  for (let col = 5; col < plan.cols; col += 4)
    for (const rect of rectangles(plan, ([c, r]) => c === col && isFloor(plan, [c, r]))) {
      const box = slab(plan, rect, HEIGHT - BEAM, HEIGHT, LOOK.beam);
      const [x, y, z] = box.from;
      boxes.push({ ...box, from: [x + 24, y, z], to: [x + 40, box.to[1], box.to[2]] });
    }
  return boxes;
}

const LADDER_KEYS = { classname: "func_ladder" };

/** A ladder on both sides of each opening in a wall: rungs to see, and the volume the game climbs. */
function windowLadders(plan: Plan): Entity[] {
  return rectangles(plan, (cell) => markAt(plan, cell) === "w").flatMap((rect) => {
    const { from, to } = slab(plan, rect, 0, SILL, "");
    const middle = (from[0] + to[0]) / 2;
    return [[from[1] - 4, from[1]] as const, [to[1], to[1] + 4] as const].flatMap(([low, high]): Entity[] => {
      const box = { from: [middle - 16, low, 0] as Point, to: [middle + 16, high, SILL] as Point };
      return [
        { keys: { classname: "func_illusionary", skin: -1 }, boxes: [{ ...box, skin: LOOK.rung }] },
        { keys: LADDER_KEYS, boxes: [{ ...box, skin: "AAATRIGGER" }] },
      ];
    });
  });
}

/**
 * A rampart's ladder for each side, by the way the side faces. The game finds which way a ladder faces by looking from the
 * player to the middle of the ladder as the map file has it, and forgets that a copy was moved. So each has a speck far
 * behind its wall, which puts its middle beyond the map: seen from anywhere, it is in the right direction.
 */
export const LADDERS = {
  td_ladder_e: [1, 0],
  td_ladder_s: [0, -1],
  td_ladder_w: [-1, 0],
  td_ladder_n: [0, 1],
} as const;
const FAR = 12_000;
const RUNGS = 16;

function ladder([dx, dy]: readonly [number, number], at: Point): Box[] {
  const half = CELL / 2;
  // `out` is away from the wall; `across` is along it.
  const box = (out: readonly [number, number], across: number, low: number, high: number): Box => {
    const from = (d: number, side: number) => (d > 0 ? out[0] : d < 0 ? -out[1] : -side);
    const to = (d: number, side: number) => (d > 0 ? out[1] : d < 0 ? -out[0] : side);
    return {
      from: [at[0] + from(dx, across), at[1] + from(dy, across), at[2] + low],
      to: [at[0] + to(dx, across), at[1] + to(dy, across), at[2] + high],
      skin: LOOK.rung,
    };
  };
  return [box([half, half + 4], RUNGS, 0, BASES.td_rampart), box([-FAR - 8, -FAR], 4, 0, 8)];
}

/** The sealed store, south of the tunnel: each base around its own origin, at the middle of its foot. */
function store(plan: Plan): { boxes: Box[]; entities: Entity[] } {
  const y = -(plan.rows * CELL) / 2 - 320;
  const walls = (from: Point, to: Point): Box[] =>
    [0, 1, 2].flatMap((axis) =>
      [false, true].map((far): Box => {
        const low = from.map((v) => v - THICK);
        const high = to.map((v) => v + THICK);
        if (far) low[axis] = to[axis] ?? 0;
        else high[axis] = from[axis] ?? 0;
        return { from: low as unknown as Point, to: high as unknown as Point, skin: LOOK.wall };
      }),
    );
  const foot = 16;
  const half = CELL / 2;
  const made = (name: string, classname: string, x: number, boxes: Box[]): Entity => ({
    keys: { classname, targetname: name },
    boxes: [...boxes, { from: [x - 4, y - 4, foot - 4], to: [x + 4, y + 4, foot + 4], skin: "ORIGIN" }],
  });
  const bases = Object.keys(BASES) as (keyof typeof BASES)[];
  return {
    boxes: walls([-640, y - 128, 0], [640, y + 128, 224]),
    entities: [
      ...[-480, -160, 160, 480].map((x): Entity => ({
        keys: { classname: "light", origin: `${x} ${y} 200`, _light: "255 236 205 200" },
      })),
      ...bases.map((name, i) => {
        const x = -576 + i * 160;
        return made(name, "func_wall", x, [
          {
            from: [x - half, y - half, foot],
            to: [x + half, y + half, foot + BASES[name]],
            skin: BASE_SKINS[name],
          },
        ]);
      }),
      ...Object.entries(LADDERS).map(([name, way], i) => {
        const x = -96 + i * 160;
        return made(name, "func_ladder", x, ladder(way, [x, y, foot]));
      }),
    ],
  };
}

function players(plan: Plan): Entity[] {
  return cellsOf(plan, "P").flatMap((cell, i): Entity[] => {
    const [x, y] = centreOf(plan, cell);
    return [
      {
        // Alternately each team's, so a server with teams still has room for both.
        keys: {
          classname: i % 2 ? "info_player_deathmatch" : "info_player_start",
          origin: `${x} ${y} 37`,
          angles: "0 0 0",
        },
      },
    ];
  });
}

/** What the plugin and the web page read: the squares' size, the north-west corner and each row of the plan. */
export function gridEntity(plan: Plan): Entity {
  const rows = Object.fromEntries(plan.lines.map((line, row) => [`td_row${String(row).padStart(2, "0")}`, line]));
  return {
    keys: {
      classname: "info_target",
      targetname: "td_grid",
      origin: "0 0 32",
      td_cell: CELL,
      td_corner: corner(plan).join(" "),
      td_size: `${plan.cols} ${plan.rows}`,
      ...rows,
    },
  };
}

export function buildCorridor(plan: Plan, wads: readonly string[]): Entity[] {
  const lamp = lamps(plan);
  const spare = store(plan);
  return [
    {
      keys: { classname: "worldspawn", mapversion: 220, wad: wads.join(";"), MaxRange: 8192 },
      boxes: [...shell(plan), ...beams(plan), ...lamp.boxes, ...spare.boxes],
    },
    gridEntity(plan),
    ...lamp.lights,
    ...players(plan),
    ...windowLadders(plan),
    ...spare.entities,
  ];
}
