// What every Tower Defence map has, whatever it looks like: the players' starts, the plan for the server's plugin to read,
// the ladders through its walls, and a sealed store with one of each turret base, which the plugin copies onto the floor.
import { type Box, type Entity, type Point, type Skin } from "./mapFile.ts";
import { LADDER, puddleTexture, type PuddleWater } from "./ownTextures.ts";
import { box, frame } from "./solids.ts";
import {
  CELL,
  type Cell,
  cellsOf,
  centreOf,
  corner,
  heightOf,
  markAt,
  type Plan,
  PUDDLE_SHAPES,
  rectangles,
} from "@nostalgia/protocol/towerDefence";

const THICK = 16;
/** The sill of an opening in a wall, which players climb to and creatures can't, and its lintel. */
export const SILL = 80;
export const LINTEL = 208;

/** How high the sill of an opening's square is, and its ceiling: where a passage goes down, the shaft is as tall as both. */
export const sillOf = (plan: Plan, cell: Cell): number => heightOf(plan, cell) + SILL;
export const lintelOf = (plan: Plan, [col, row]: Cell): number =>
  Math.max(
    ...[
      [0, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([dx = 0, dy = 0]): Cell => [col + dx, row + dy])
      .filter((cell, i) => !i || markAt(plan, cell) === "w")
      .map((cell) => heightOf(plan, cell) + LINTEL),
  );

/** What the turret bases and ladders of a map are made of. */
export type BaseSkins = { low: Skin; middle: Skin; rampart: Skin; store: string; puddle: PuddleWater };

/** The turret bases' heights. A player can jump onto the first, a "super" creature over the first two. */
export const BASES = { td_base1: 32, td_base2: 56, td_rampart: 96 } as const;
type Rect = { col: number; row: number; cols: number; rows: number };

function slab(plan: Plan, { col, row, cols, rows }: Rect, low: number, high: number, skin: Skin): Box {
  const [x, y] = corner(plan);
  return {
    from: [x + col * CELL, y - (row + rows) * CELL, low],
    to: [x + (col + cols) * CELL, y - row * CELL, high],
    skin,
  };
}

const LADDER_KEYS = { classname: "func_ladder" };

/** A ladder on both sides of each opening in a wall: rungs to see, and the volume the game climbs. */
export function windowLadders(plan: Plan): Entity[] {
  const levels = new Set(cellsOf(plan, "w").map((cell) => heightOf(plan, cell)));
  const openings = [...levels].flatMap((level) =>
    rectangles(plan, (cell) => markAt(plan, cell) === "w" && heightOf(plan, cell) === level),
  );
  /** What one stands on beside an opening: the ground, or a lower part of the same passage. */
  const footOf = (cell: Cell) => (markAt(plan, cell) === "w" ? sillOf(plan, cell) : heightOf(plan, cell));
  return openings.flatMap((rect) => {
    const { from, to } = slab(plan, rect, 0, SILL, "");
    const middle = (from[0] + to[0]) / 2;
    const level = heightOf(plan, [rect.col, rect.row]);
    const sides = [
      [from[1] - 4, from[1], footOf([rect.col, rect.row + rect.rows])],
      [to[1], to[1] + 4, footOf([rect.col, rect.row - 1])],
    ] as const;
    return sides.flatMap(([low, high, foot]): Entity[] => {
      if (foot >= level + SILL) return [];
      const box = { from: [middle - 16, low, foot] as Point, to: [middle + 16, high, level + SILL] as Point };
      return [
        {
          keys: { classname: "func_illusionary", skin: -1, rendermode: 4, renderamt: 255, zhlt_noclip: 1 },
          boxes: [{ ...box, skin: LADDER, along: -box.from[0] }],
        },
        { keys: LADDER_KEYS, boxes: [{ ...box, skin: "AAATRIGGER" }] },
      ];
    });
  });
}

/**
 * A rampart's ladder for each side, by the way the side faces. The game finds which way a ladder faces by looking from the
 * player to the middle of the ladder as the map file has it, and forgets that a copy was moved. So each has an unseen plate
 * far behind its wall, with that middle inside it. Whoever touches the ladder looks at its front or, past its side or over
 * its top, at the plate, which faces the same way. Looking at neither leaves a player hanging: no weight, and no key works.
 */
export const LADDERS = {
  td_ladder_e: [1, 0],
  td_ladder_s: [0, -1],
  td_ladder_w: [-1, 0],
  td_ladder_n: [0, 1],
} as const;
/**
 * How far behind the wall the plate begins and ends, and how far it reaches to each side, down and up. Its middle is higher
 * than any player on a ladder: looking down at it, they would see the ladder's top, which nobody climbs.
 */
const PLATE = { near: 5_000, far: 15_000, aside: 2_500, down: 1_500, up: 3_500 };
const RUNGS = 16;

function ladder([dx, dy]: readonly [number, number], at: Point): Box[] {
  const half = CELL / 2;
  // `out` is away from the wall; `across` is along it.
  const box = (out: readonly [number, number], across: number, low: number, high: number, skin: Skin): Box => {
    const from = (d: number, side: number) => (d > 0 ? out[0] : d < 0 ? -out[1] : -side);
    const to = (d: number, side: number) => (d > 0 ? out[1] : d < 0 ? -out[0] : side);
    return {
      from: [at[0] + from(dx, across), at[1] + from(dy, across), at[2] + low],
      to: [at[0] + to(dx, across), at[1] + to(dy, across), at[2] + high],
      skin,
      along: across - at[dx ? 1 : 0],
    };
  };
  return [
    box([half, half + 4], RUNGS, 0, BASES.td_rampart, LADDER),
    box([-PLATE.far, -PLATE.near], PLATE.aside, -PLATE.down, PLATE.up, "NULL"),
  ];
}

/** How far a puddle lies above the ground: enough not to flicker with it from afar. */
const PUDDLE_UP = 1;
/** Where each kind of puddle is in the store, in one row behind the bases. */
export const puddleName = (shape: number) => `td_puddle${shape + 1}`;

/** One of each kind of puddle: only its top is drawn. */
function puddles(y: number, foot: number, water: PuddleWater): Entity[] {
  return PUDDLE_SHAPES.map(([cols, rows], shape): Entity => {
    const x = -400 + shape * 200;
    const [wide, deep] = [(cols * CELL) / 2, (rows * CELL) / 2];
    return {
      keys: {
        classname: "func_illusionary",
        targetname: puddleName(shape),
        rendermode: 4,
        renderamt: 255,
        skin: -1,
        zhlt_noclip: 1,
      },
      boxes: [{ from: [x - 4, y - 4, foot - 4], to: [x + 4, y + 4, foot + 4], skin: "ORIGIN" }],
      solids: [
        box(frame([x, y, foot], 270), [-wide, wide], [-deep, deep], [0, PUDDLE_UP], {
          top: { t: puddleTexture(water, [cols, rows]), fit: [cols * CELL, rows * CELL] },
          side: "NULL",
        }),
      ],
    };
  });
}

/** The sealed store, south of the tunnel: each base around its own origin, at the middle of its foot. */
export function store(plan: Plan, skins: BaseSkins, y: number): { boxes: Box[]; entities: Entity[] } {
  const walls = (from: Point, to: Point): Box[] =>
    [0, 1, 2].flatMap((axis) =>
      [false, true].map((far): Box => {
        const low = from.map((v) => v - THICK);
        const high = to.map((v) => v + THICK);
        if (far) low[axis] = to[axis] ?? 0;
        else high[axis] = from[axis] ?? 0;
        return { from: low as unknown as Point, to: high as unknown as Point, skin: skins.store };
      }),
    );
  const foot = 16;
  const half = CELL / 2;
  const made = (name: string, classname: string, x: number, boxes: Box[]): Entity => ({
    keys: { classname, targetname: name },
    boxes: [...boxes, { from: [x - 4, y - 4, foot - 4], to: [x + 4, y + 4, foot + 4], skin: "ORIGIN" }],
  });
  const looks = { td_base1: skins.low, td_base2: skins.middle, td_rampart: skins.rampart };
  const bases = Object.keys(BASES) as (keyof typeof BASES)[];
  return {
    boxes: walls([-640, y - 160, 0], [640, y + 128, 224]),
    entities: [
      // On both sides of the bases: what hangs in line with them leaves two of their sides dark.
      ...[-576, -336, -96, 160, 480].flatMap((x) =>
        [-110, 100].map((aside): Entity => ({
          keys: { classname: "light", origin: `${x} ${y + aside} 150`, _light: "255 240 220 130" },
        })),
      ),
      ...bases.map((name, i) => {
        const x = -576 + i * 160;
        return made(name, "func_wall", x, [
          {
            from: [x - half, y - half, foot],
            to: [x + half, y + half, foot + BASES[name]],
            skin: looks[name],
          },
        ]);
      }),
      ...Object.entries(LADDERS).map(([name, way], i) => {
        const x = -96 + i * 160;
        return made(name, "func_ladder", x, ladder(way, [x, y, foot]));
      }),
      ...puddles(y - 64, foot, skins.puddle),
    ],
  };
}

export function players(plan: Plan): Entity[] {
  return cellsOf(plan, "P").flatMap((cell): Entity[] => {
    const [x, y] = centreOf(plan, cell);
    return [
      {
        // All the Counter-Terrorists', whose side everyone is on: the game lets no more join it than it has starts.
        keys: {
          classname: "info_player_start",
          origin: `${x} ${y} ${heightOf(plan, cell) + 37}`,
          angles: "0 0 0",
        },
      },
    ];
  });
}

/** What the plugin and the web page read: the squares' size, the north-west corner and each row of the plan. */
export function gridEntity(plan: Plan): Entity {
  const keyed = (key: string, lines: readonly string[]) =>
    Object.fromEntries(lines.map((line, row) => [`${key}${String(row).padStart(2, "0")}`, line]));
  return {
    keys: {
      classname: "info_target",
      targetname: "td_grid",
      origin: "0 0 32",
      td_cell: CELL,
      td_corner: corner(plan).join(" "),
      td_size: `${plan.cols} ${plan.rows}`,
      ...keyed("td_row", plan.lines),
      // Only of a map that goes up and down.
      ...keyed("td_high", plan.levels ?? []),
    },
  };
}
