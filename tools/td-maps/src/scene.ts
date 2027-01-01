// Gathers what a map is made of, and builds the parts that all looks share: the ground, the buildings' bulk, the walls no
// one sees that keep players on the floor, the sky, the creatures' portal and the crystal.
import {
  CELL,
  type Cell,
  cellsOf,
  corner,
  CRYSTAL_LIGHT,
  CRYSTAL_LOOKS,
  type CrystalLook,
  crystalName,
  heightOf,
  isFloor,
  isRamp,
  markAt,
  rectangles,
  riseOf,
} from "@nostalgia/protocol/towerDefence";
import { lintelOf, SILL } from "./arena.ts";
import { type Drawing, drawnAt, roofOf, tallOf } from "./drawing.ts";
import type { Entity, Point, Solid } from "./mapFile.ts";
import { crystalTexture, GLOW, PORTAL } from "./ownTextures.ts";
import { type Path, pathway } from "./pathway.ts";
import { inTheWay, type Room, roomOf, type Thing } from "./room.ts";
import { arch, box, column, type Frame, frame, moved, type Paint, type Paints, place, slab, solid } from "./solids.ts";

/** How far beyond the plan the world goes on, and how high and deep. */
export const SKIRT = 384;
const SKY = 1216;
const DEEP = 192;
/** The portal's and the crystal's openings. */
const GATE = { width: 256, spring: 72, top: 232, thick: 28 } as const;

/** A solid moved, its textures with it. */
const shifted = (sides: Solid, by: Point): Solid =>
  sides.map((side) => {
    const along = (axis: Point) => axis[0] * by[0] + axis[1] * by[1] + axis[2] * by[2];
    const moved = (point: Point) => point.map((value, i) => value + by[i]!) as unknown as Point;
    return {
      ...side,
      points: side.points.map(moved) as unknown as typeof side.points,
      corners: side.corners.map(moved),
      shift: [side.shift[0] - along(side.u) / side.scale[0], side.shift[1] - along(side.v) / side.scale[1]],
    };
  });

/** How much of a wall's top its trim takes. */
export const CORNICE = 24;

export type Sign = { at: Point; yaw: number; width: number; height: number };

export class Scene {
  /** Walls and ground: what splits the map for drawing and stops its light. */
  readonly world: Solid[] = [];
  /** What is too fine to split the map for. Players pass through it, so that nothing small ever holds them. */
  readonly detail: Solid[] = [];
  /** See-through textures: leaves, fences, icicles. */
  readonly masked: Solid[] = [];
  readonly entities: Entity[] = [];
  /** Places the walls' dressing keeps clear of, and how far: the arches. */
  readonly keep: (readonly [x: number, y: number, far: number])[] = [];
  /** What stands or hangs somewhere, and the room it takes. */
  readonly things: Thing[] = [];
  /** Places for Nostalgia's signs, as the server's sign plugin has them (apps/server/native/adverts/spots.ini). */
  readonly signs: Sign[] = [];
  readonly drawing: Drawing;
  /** Nothing hides anything from anyone, so cuts through the open space would only cost, and so would many small pieces. */
  airy = false;
  /** The least light on see-through pieces (0 to 1), so that a tree's sheets that face away from the sun don't go black. */
  leafLight = 0;
  /** Heights to cut the open space at, so that a low street doesn't draw what only shows over the roofs. */
  readonly cuts: number[] = [];
  /** Roofs are only for pictures from above: no player gets to see one. */
  readonly roofs: boolean;
  private readonly shapes = new Map<string, number>();
  constructor(drawing: Drawing, roofs = false) {
    this.drawing = drawing;
    this.roofs = roofs;
  }

  /** What is where these rooms are: another thing, or a wall. */
  private blocker(rooms: readonly Room[]): string | undefined {
    const walls = this.world
      .filter((solid) => !/^CLIP$/i.test(solid[0]!.texture))
      .map(roomOf)
      .filter((room) => room.high[2] > 0);
    return inTheWay(rooms, this.things) ?? inTheWay(rooms, [{ name: "a wall", rooms: walls }]);
  }
  /** Puts a thing there if nothing else is, and tells whether it did. */
  put(name: string, solids: readonly Solid[]): boolean {
    const rooms = solids.map(roomOf);
    if (this.blocker(rooms)) return false;
    this.things.push({ name, rooms });
    this.detail.push(...solids);
    return true;
  }
  /** The same for what the map can't do without: throws when it doesn't fit. */
  must(name: string, solids: readonly Solid[]): void {
    this.reserve(name, solids.map(roomOf));
    this.detail.push(...solids);
  }
  /** Room for a thing if nothing else is there, and whether it got it. */
  offer(name: string, rooms: readonly Room[]): boolean {
    if (this.blocker(rooms)) return false;
    this.things.push({ name, rooms });
    return true;
  }
  /** Room for a thing that is no decoration piece of its own, such as a tree. */
  reserve(name: string, rooms: readonly Room[]): void {
    const blocker = this.blocker(rooms);
    if (blocker)
      throw new Error(`no room for ${name} at ${rooms[0]?.low.map(Math.round).join(" ")}: ${blocker} is there`);
    this.things.push({ name, rooms });
  }

  /**
   * A see-through piece that stands in many places: compiled once, where it stands first, and the same again elsewhere,
   * turned by `yaw`. `make` gives it around the map's middle.
   */
  copy(shape: string, at: Point, yaw: number, make: () => Solid[]): void {
    const origin = at.map((value) => Math.round(value)).join(" ");
    const keys = {
      classname: "func_illusionary",
      rendermode: 4,
      renderamt: 255,
      skin: -1,
      zhlt_noclip: 1,
      angles: `0 ${Math.round(yaw)} 0`,
    };
    const name = `td_shape_${shape}`;
    const before = this.shapes.get(shape);
    this.shapes.set(shape, (before ?? 0) + 1);
    if (before) {
      this.entities.push({ keys: { ...keys, origin, zhlt_usemodel: name } });
      return;
    }
    const shift = at.map((value) => Math.round(value)) as unknown as Point;
    this.entities.push({
      keys: { ...keys, targetname: name },
      boxes: [
        {
          from: [shift[0] - 2, shift[1] - 2, shift[2]],
          to: [shift[0] + 2, shift[1] + 2, shift[2] + 4],
          skin: "ORIGIN",
        },
      ],
      solids: make().map((sides) => shifted(sides, shift)),
    });
  }

  /** A model the game has, turned as it stands. */
  model(model: string, [x, y, z]: Point, yaw = 0, scale = 1): void {
    const keys = {
      classname: "cycler_sprite",
      model,
      origin: `${x} ${y} ${z}`,
      angles: `0 ${Math.round(yaw)} 0`,
      scale,
    };
    this.entities.push({ keys: { ...keys, framerate: 10 } });
  }
  light([x, y, z]: Point, colour: string): void {
    this.entities.push({ keys: { classname: "light", origin: `${x} ${y} ${z}`, _light: colour } });
  }
  sprite(model: string, [x, y, z]: Point, keys: Record<string, string | number> = {}): void {
    const all = {
      classname: "env_sprite",
      model,
      origin: `${x} ${y} ${z}`,
      rendermode: 5,
      renderamt: 200,
      spawnflags: 1,
    };
    this.entities.push({ keys: { ...all, framerate: 10, scale: 1, ...keys } });
  }
}

/** What is behind a place on a wall: a building's number, a yard or an opening, and how tall it is from the wall's foot. */
export type Behind = { mark: string; tall: number };
function behind(scene: Scene, f: Frame, a: number): Behind {
  const [x, y] = place(f, [a, -CELL / 2, 0]);
  const [west, north] = corner(scene.drawing.plan);
  const cell: Cell = [Math.floor((x - west) / CELL), Math.floor((north - y) / CELL)];
  const mark = drawnAt(scene.drawing, cell);
  return { mark, tall: /[1-9]/.test(mark) ? roofOf(scene.drawing, cell) - f.at[2] : 0 };
}

/** Everything behind a wall from `from` to `to` along it. */
export function allBehind(scene: Scene, f: Frame, from: number, to: number): Behind[] {
  const steps = Math.max(1, Math.ceil((to - from) / (CELL / 2)));
  return Array.from({ length: steps + 1 }, (_, i) => behind(scene, f, from + ((to - from) * i) / steps));
}

/**
 * A framed board on a wall, for the plugin to hang its picture on: `a` along the wall, `z` its middle. Keep it above
 * everyone's reach, and call it before the wall is dressed, so that it has the room. Throws where there isn't a wall
 * behind all of it: over an opening it would close the way through to the eye.
 */
export function signBoard(
  scene: Scene,
  f: Frame,
  yaw: number,
  a: number,
  z: number,
  [width, height]: readonly [number, number],
  wood: Paint,
): void {
  const [w, h, rim] = [width / 2, height / 2, 7];
  for (const { mark, tall } of allBehind(scene, f, a - w - rim, a + w + rim))
    if (!/[1-9]/.test(mark) || tall < z + h + rim + CORNICE)
      throw new Error(`a sign of ${width} by ${height} at ${a} along its wall has "${mark}" behind it`);
  scene.must("a sign", [
    box(f, [a - w, a + w], [0, 3], [z - h, z + h], "BLACK"),
    box(f, [a - w - rim, a + w + rim], [0, 8], [z + h, z + h + rim], wood),
    box(f, [a - w - rim, a + w + rim], [0, 8], [z - h - rim, z - h], wood),
    box(f, [a - w - rim, a - w], [0, 8], [z - h, z + h], wood),
    box(f, [a + w, a + w + rim], [0, 8], [z - h, z + h], wood),
  ]);
  const at = place(f, [a, 3, z]);
  scene.signs.push({ at, yaw, width, height });
}

/** The middle of a square's edge or of any place on the plan, counted in squares from its north-west corner. */
export function onPlan({ plan }: Drawing, col: number, row: number, z = 0): Point {
  const [x, y] = corner(plan);
  return [x + col * CELL, y - row * CELL, z];
}

const WORLD: Frame = frame([0, 0, 0], 270);
/** A box in the map's own directions. */
export const block = (from: Point, to: Point, paints: Paints): Solid =>
  box(WORLD, [from[0], to[0]], [-to[1], -from[1]], [from[2], to[2]], paints);

export function cover(scene: Scene, test: (cell: Cell) => boolean, low: number, high: number, paints: Paints): Solid[] {
  return rectangles(scene.drawing.plan, test).map(({ col, row, cols, rows }) =>
    block(onPlan(scene.drawing, col, row + rows, low), onPlan(scene.drawing, col + cols, row, high), paints),
  );
}

/** Every height the map's squares have, lowest first. */
function heights({ drawing: { plan } }: Scene): number[] {
  const all = new Set<number>();
  for (let row = 0; row < plan.rows; row++)
    for (let col = 0; col < plan.cols; col++) all.add(heightOf(plan, [col, row]));
  return [...all].toSorted((a, b) => a - b);
}

/** The same, each square from `low` to `high` over its own ground; with no `low`, from the map's foot. */
export function coverLevels(
  scene: Scene,
  test: (cell: Cell) => boolean,
  low: number | undefined,
  high: number,
  paints: Paints,
) {
  const { plan } = scene.drawing;
  return heights(scene).flatMap((level) =>
    cover(
      scene,
      (cell) => heightOf(plan, cell) === level && test(cell),
      low === undefined ? -16 : level + low,
      level + high,
      paints,
    ),
  );
}

/** How high and how deep a ramp's steps are: even, and low enough to run up. */
const STEP = { high: 8, deep: 16 } as const;

type Ramp = {
  /** At its foot: `out` goes down the ramp, `along` across it. */
  f: Frame;
  wide: number;
  rise: number;
  long: number;
  /** Its slope, `under` below where one walks, down to `bottom`. */
  wedge: (under: number, bottom: number, paint: Paints) => Solid;
};
function rampsOf(scene: Scene): Ramp[] {
  const { plan } = scene.drawing;
  return rectangles(plan, (cell) => isRamp(plan, cell)).map(({ col, row, cols, rows }) => {
    const [east, south] = riseOf(plan, [col, row]);
    const down = south < 0 ? 270 : south > 0 ? 90 : east < 0 ? 0 : 180;
    const [wide, long] = south ? [cols * CELL, rows * CELL] : [rows * CELL, cols * CELL];
    const rise = (Math.abs(east || south) * long) / CELL;
    const low = Math.min(heightOf(plan, [col, row]), heightOf(plan, [col + cols - 1, row + rows - 1]));
    const foot = low - Math.abs(east || south) / 2;
    const f = frame(
      [...(onPlan(scene.drawing, col + cols / 2, row + rows / 2).slice(0, 2) as [number, number]), foot],
      down,
    );
    const across = { ...f, along: f.out, out: [-f.along[0], -f.along[1]] as const };
    const wedge = (under: number, bottom: number, paint: Paints) =>
      slab(
        across,
        [
          [-long / 2, bottom - foot],
          [long / 2, bottom - foot],
          [long / 2, 0.01 - under],
          [-long / 2, rise - under],
        ],
        [-wide / 2, wide / 2],
        paint,
      );
    return { f, wide, rise, long, wedge };
  });
}

/** The ramps as bare slopes, `deep` thick. */
export const slopes = (scene: Scene, deep: number, paints: Paints): void => {
  for (const { f, wedge } of rampsOf(scene)) scene.world.push(wedge(0, f.at[2] - deep, paints));
};

/**
 * The ramps: broad stairs to look at, over an even slope to walk on, which is what the creatures go by too. The steps'
 * edges touch the slope.
 */
export function ramps(scene: Scene, tread: Paint, riser: Paint): void {
  for (const { f, wide, rise, long, wedge } of rampsOf(scene)) {
    scene.world.push(wedge(STEP.high, -16, riser), wedge(0, -16, "CLIP"));
    for (let i = 0; i * STEP.high < rise; i++) {
      const top = rise - i * STEP.high;
      const edge = -long / 2 + i * STEP.deep;
      scene.detail.push(
        box(f, [-wide / 2, wide / 2], [edge, edge + STEP.deep], [top - 2 * STEP.high, top - STEP.high], {
          side: riser,
          top: tread,
          bottom: "NULL",
        }),
      );
    }
  }
}

export type Ground = {
  /** The way where no path is laid on it, yards, and the land around the map. */
  way: Paint;
  path?: Path;
  yard: Paint;
  /** Where it is higher than the way, its sides are cliffs. */
  land: Paints;
  water?: { paint: Paint; down: number };
  /** The stairs between two levels. */
  stairs?: { tread: Paint; riser: Paint };
};

export function ground(scene: Scene, { way, path, yard, land, water, stairs }: Ground): void {
  const { plan } = scene.drawing;
  const mark = (cell: Cell) => drawnAt(scene.drawing, cell);
  const laid = path && pathway(scene.drawing, path, way);
  const floor = (cell: Cell) => isFloor(plan, cell);
  scene.world.push(
    ...(laid?.solids ?? []),
    ...coverLevels(scene, (cell) => floor(cell) && !isRamp(plan, cell) && !laid?.covers(cell), undefined, 0, way),
    ...coverLevels(scene, (cell) => mark(cell) === ",", undefined, 0, yard),
    ...coverLevels(scene, (cell) => !floor(cell) && !",~".includes(mark(cell)), undefined, 0, land),
  );
  if (stairs) ramps(scene, stairs.tread, stairs.riser);
  if (water) scene.world.push(...cover(scene, (cell) => mark(cell) === "~", -DEEP, -water.down, water.paint));
  const [west, north] = corner(plan);
  const [x, y] = [-west, north];
  scene.world.push(
    block([-x - SKIRT, y, -16], [x + SKIRT, y + SKIRT, 0], land),
    block([-x - SKIRT, -y - SKIRT, -16], [x + SKIRT, -y, 0], land),
    block([-x - SKIRT, -y, -16], [-x, y, 0], land),
    block([x, -y, -16], [x + SKIRT, y, 0], land),
  );
}

/** The sky around it all, the deep below, and the walls that keep players on the floor: shots pass through those. */
export function enclose(scene: Scene, open?: (cell: Cell) => boolean, over = "2"): void {
  if (!scene.roofs) roofline(scene, open, over);
  skyBox(scene, DEEP);
  fences(scene);
}

/** The sky on every side, and `deep` below the map's foot. */
export function skyBox({ drawing: { plan }, world }: Scene, deep: number): void {
  const [west, north] = corner(plan);
  const [x, y] = [-west + SKIRT, north + SKIRT];
  const sky = (from: Point, to: Point) => world.push(block(from, to, "SKY"));
  sky([-x - 16, -y - 16, SKY], [x + 16, y + 16, SKY + 16]);
  sky([-x - 16, -y - 16, -deep - 16], [x + 16, y + 16, -deep]);
  sky([-x - 16, -y, -deep], [-x, y, SKY]);
  sky([x, -y, -deep], [x + 16, y, SKY]);
  sky([-x - 16, -y - 16, -deep], [x + 16, -y, SKY]);
  sky([-x - 16, y, -deep], [x + 16, y + 16, SKY]);
}

/** The walls no one sees that keep players on the floor: shots pass through them. */
export function fences(scene: Scene): void {
  const { plan } = scene.drawing;
  const closed = (cell: Cell) => !isFloor(plan, cell) && markAt(plan, cell) !== "w";
  scene.world.push(...cover(scene, closed, 0, SKY, "CLIP"));
  scene.world.push(
    ...lintels(scene).flatMap((high) =>
      cover(scene, (cell) => markAt(plan, cell) === "w" && lintelOf(plan, cell) === high, high, SKY, "CLIP"),
    ),
  );
}

/** The heights of the openings' ceilings. */
const lintels = ({ drawing: { plan } }: Scene): number[] => [
  ...new Set(cellsOf(plan, "w").map((cell) => lintelOf(plan, cell))),
];

/** How thick the walls around a map are, in squares: buildings there only hide the land behind them. */
const RIM = 3;

/**
 * The sky comes down onto the roofs between two streets, so that neither draws the other: over every building's square that
 * isn't at the front of a street, where its parapet needs the room. At the rim it goes on across the land outside, or one
 * would look around the end. A look keeps the roofs clear that it has more to show on (`open`). `over` is the number of the
 * building over an opening (Bulk). What is no part of the walls shows through that sky, so nothing may stand taller behind it.
 */
export function roofline(scene: Scene, open: (cell: Cell) => boolean = () => false, over = "2"): void {
  const { plan } = scene.drawing;
  const { cols, rows } = plan;
  const mark = (cell: Cell) => drawnAt(scene.drawing, cell);
  const behind = ([col, row]: Cell) =>
    /[1-9w]/.test(mark([col, row])) &&
    ![-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => isFloor(plan, [col + dx, row + dy])));
  const inner = ([col, row]: Cell) => col >= RIM && row >= RIM && col < cols - RIM && row < rows - RIM;
  // A square of the rim belongs to the building next to it further in, if that closes a street off.
  const inward = ([col, row]: Cell): Cell => [
    Math.min(cols - RIM - 1, Math.max(RIM, col)),
    Math.min(rows - RIM - 1, Math.max(RIM, row)),
  ];
  const corners = ([col, row]: Cell) => (col < RIM || col >= cols - RIM) && (row < RIM || row >= rows - RIM);
  const closes = (cell: Cell) => !open(cell) && !corners(cell) && behind(inward(cell)) && (inner(cell) || behind(cell));
  const before = scene.world.length;
  const roof = (cell: Cell) => heightOf(plan, cell) + tallOf(mark(cell) === "w" ? over : mark(cell));
  const roofs = new Set<number>();
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) if (closes([col, row])) roofs.add(roof([col, row]));
  for (const high of roofs)
    scene.world.push(...cover(scene, (cell) => closes(cell) && roof(cell) === high, high, SKY, "SKY"));
  const [west, north] = corner(plan);
  const [x, y] = [-west, north];
  const outside = (from: Point, to: Point) => scene.world.push(block(from, to, "SKY"));
  for (let row = RIM; row < rows - RIM; row++) {
    const [low, high] = [y - (row + 1) * CELL, y - row * CELL];
    if (closes([0, row])) outside([-x - SKIRT, low, 0], [-x, high, SKY]);
    if (closes([cols - 1, row])) outside([x, low, 0], [x + SKIRT, high, SKY]);
  }
  for (let col = RIM; col < cols - RIM; col++) {
    const [low, high] = [-x + col * CELL, -x + (col + 1) * CELL];
    if (closes([col, 0])) outside([low, y, 0], [high, y + SKIRT, SKY]);
    if (closes([col, rows - 1])) outside([low, -y - SKIRT, 0], [high, -y, SKY]);
  }
  // A tree that reaches into the sky's walls would be cut off there.
  const cut = inTheWay(scene.world.slice(before).map(roomOf), scene.things);
  if (cut) throw new Error(`the sky between the streets cuts ${cut}`);
}

/** How far apart the cuts across the map are, in squares. */
export const CUT = 6;

/** Cuts through the open space every few squares, so that the engine looks no further down a street than it has to. */
export function hints({ airy, cuts, drawing: { plan } }: Scene): Solid[] {
  if (airy) return [];
  const [west, north] = corner(plan);
  const [x, y] = [-west + SKIRT, north + SKIRT];
  // Only the side on the cut is a hint; the compiler skips the others.
  const cut = (from: Point, to: Point, facing: 0 | 1 | 2) =>
    block(from, to, "SKIP").map((side) =>
      side.points.every((point) => point[facing] === from[facing]) ? { ...side, texture: "HINT" } : side,
    );
  const lines = (count: number) => Array.from({ length: Math.ceil(count / CUT) - 1 }, (_, i) => (i + 1) * CUT);
  return [
    ...cuts.map((z) => cut([-x, -y, z], [x, y, z + 8], 2)),
    ...lines(plan.cols).map((col) => cut([west + col * CELL, -y, 0], [west + col * CELL + 8, y, SKY], 0)),
    ...lines(plan.rows).map((row) => cut([-x, north - row * CELL, 0], [x, north - row * CELL + 8, SKY], 1)),
  ];
}

/** Walls without their roof, which only pictures from above show. */
const roofed = (scene: Scene, paints: Paints): Paints =>
  scene.roofs || typeof paints === "string" || "t" in paints ? paints : { ...paints, top: "NULL" };

export type Bulk = {
  /** How tall the wall over an opening is, or how high it is over each of its squares. */
  over?: number | ((cell: Cell) => number);
  /** The roofs are low enough for players to see. */
  tops?: boolean;
};
/** The bulk of each building, and of the walls players climb through. */
export function bulk(
  scene: Scene,
  paint: (mark: string) => Paints,
  sill: Paints,
  { over = 2, tops = false }: Bulk = {},
): void {
  const { plan } = scene.drawing;
  const skin = (tall: string) => (tops ? paint(tall) : roofed(scene, paint(tall)));
  const mark = (cell: Cell) => drawnAt(scene.drawing, cell);
  for (let tall = 1; tall <= 9; tall++)
    scene.world.push(
      ...coverLevels(scene, (cell) => mark(cell) === String(tall), 0, tallOf(String(tall)), skin(String(tall))),
    );
  const opening = (cell: Cell) => mark(cell) === "w";
  scene.world.push(...coverLevels(scene, opening, 0, SILL, sill));
  const topOf = (cell: Cell) => (typeof over === "function" ? over(cell) : heightOf(plan, cell) + tallOf(String(over)));
  const walls = new Map(
    cellsOf(plan, "w").map((cell) => {
      const [low, high] = [lintelOf(plan, cell), topOf(cell)];
      return [`${low} ${high}`, [low, high] as const];
    }),
  );
  for (const [low, high] of walls.values())
    scene.world.push(
      ...cover(
        scene,
        (cell) => opening(cell) && lintelOf(plan, cell) === low && topOf(cell) === high,
        low,
        high,
        skin(typeof over === "number" ? String(over) : "3"),
      ),
    );
}

export type GateSkin = { stone: Paints; wall: Paint; inside: Paint; tall: number };

/** An opening at the middle of a wall, `deep` into it: the arch, the roof over what is behind, and a dark inside. */
function opening(scene: Scene, f: Frame, deep: number, { stone, wall, inside, tall }: GateSkin): void {
  const half = GATE.width / 2;
  const { stones, corners } = arch(f, { ...GATE, out: [-20, 22], wall: [-24, 0] }, stone, wall);
  scene.detail.push(...stones);
  scene.world.push(
    ...corners,
    box(f, [-half, half], [-deep, 0], [GATE.top, tall], { side: wall, bottom: inside }),
    box(f, [-half, half], [-deep, -deep + 8], [0, GATE.top], inside),
    box(f, [-half, -half + 6], [-deep, -24], [0, GATE.top], inside),
    box(f, [half - 6, half], [-deep, -24], [0, GATE.top], inside),
  );
  // A plinth on each side, and a keystone.
  for (const side of [-1, 1]) {
    const middle = side * (half + 26);
    scene.detail.push(
      box(f, [middle - 24, middle + 24], [0, 34], [0, 20], stone),
      box(f, [middle - 20, middle + 20], [0, 30], [20, 72], stone),
      box(f, [middle - 24, middle + 24], [0, 34], [72, 84], stone),
    );
  }
  const crown = GATE.spring + half;
  scene.detail.push(box(f, [-18, 18], [-20, 32], [crown - 8, crown + 44], stone));
}

/** Glowing stones set in the arch. */
function runes(scene: Scene, f: Frame, glow: string): void {
  for (const i of [1, 2, 3, 4, 6, 7, 8, 9]) {
    const angle = (Math.PI * i) / 10;
    const r = GATE.width / 2 + 14;
    const [a, z] = [Math.cos(angle) * r, GATE.spring + Math.sin(angle) * r];
    scene.detail.push(box(f, [a - 5, a + 5], [18, 25], [z - 7, z + 7], glow));
  }
  scene.detail.push(box(f, [-8, 8], [28, 35], [GATE.spring + 138, GATE.spring + 158], glow));
  for (const side of [-1, 1]) {
    const middle = side * (GATE.width / 2 + 26);
    scene.detail.push(box(f, [middle - 7, middle + 7], [26, 33], [32, 60], glow));
  }
}

/** Where creatures come from: a whirl of light in an arch, and the dark behind it. `f` is the middle of its foot. */
export function portal(scene: Scene, f: Frame, skin: GateSkin): void {
  opening(scene, f, 2 * CELL, skin);
  runes(scene, f, GLOW.violet);
  const whirl = (out: number, grow: number, amount: number) =>
    scene.entities.push({
      keys: {
        classname: "func_illusionary",
        targetname: "td_portal",
        rendermode: 5,
        renderamt: amount,
        skin: -1,
        zhlt_noclip: 1,
      },
      solids: [
        box(f, [-122 * grow, 122 * grow], [out - 1, out], [0, 204 * grow], {
          front: { t: PORTAL.name, fit: [PORTAL.size, PORTAL.size] },
          side: "NULL",
        }),
      ],
    });
  whirl(-22, 1, 255);
  whirl(-64, 0.85, 140);
  scene.light(place(f, [0, 60, 110]), "150 60 255 150");
  scene.light(place(f, [0, -44, 110]), "190 90 255 160");
}

/** Two cones on each other: the crystal's shape. `cut` is how high its top has broken off, aslant. */
function shard(f: Frame, radius: number, [low, high]: readonly [number, number], t: string, cut?: number): Solid[] {
  const g = { ...f, at: [f.at[0], f.at[1], 0] as const };
  const sides = 6;
  const waist = low + (high - low) * 0.38;
  const around = (r: number, z: (i: number) => number): Point[] =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + 0.5) / sides) * 2 * Math.PI;
      const up = z(i);
      // Further in the higher it is, as the cone goes.
      const reach = up > waist ? (r * (high - up)) / (high - waist) : r;
      return [Math.cos(angle) * reach, Math.sin(angle) * reach, up];
    });
  const foot = column(g, sides, 2, radius, [low, waist], t);
  if (cut === undefined) return [column(g, sides, radius, 0, [waist, high], t), foot];
  const slant = (i: number) => cut + Math.cos(((i + 0.5) / sides) * 2 * Math.PI) * 9;
  return [solid(g, [...around(radius, () => waist), ...around(radius, slant)], t), foot];
}

/** A splinter that lies on the crystal's foot or before it, pointing `yaw`. */
const fallen = (f: Frame, [a, o, z]: Point, yaw: number, long: number, t: string): Solid => {
  const turn = (yaw * Math.PI) / 180;
  const [x, y] = [Math.cos(turn) * long, Math.sin(turn) * long];
  const thick = long * 0.26;
  const wide = [-1, 1].map((side): Point => [
    a + x * 0.4 - Math.sin(turn) * thick * side,
    o + y * 0.4 + Math.cos(turn) * thick * side,
    z,
  ]);
  return solid(f, [[a, o, z], ...wide, [a + x, o + y, z], [a + x * 0.4, o + y * 0.4, z + thick * 1.3]], t);
};

/** One look of the crystal (crystal.ts). All are at the same place, and the plugin shows one; the map starts with the whole. */
function crystalPieces(scene: Scene, at: Frame, look: CrystalLook): void {
  const t = crystalTexture(look);
  const [x, y] = at.at;
  const keys = { targetname: crystalName(look), rendermode: 2, renderamt: look ? 0 : 225 };
  const cut = [undefined, undefined, 164, 138, 108][look];
  const beside = [
    look < 3
      ? shard(moved(at, -46, 8), 11, [42, 92], t, look === 2 ? 74 : undefined)
      : [fallen(at, [-20, 20, 42], 150, 34, t)],
    look < 4
      ? shard(moved(at, 44, -6), 13, [42, 104], t, look === 3 ? 76 : undefined)
      : [fallen(at, [18, 14, 42], 20, 36, t)],
    look > 1 ? [fallen(at, [12, 40, 42], 60, 20, t)] : [],
    look > 2 ? [fallen(at, [-52, 52, 0], 100, 34, t)] : [],
    look > 3 ? [fallen(at, [40, 62, 0], 40, 42, t), fallen(at, [-12, 74, 0], 200, 30, t)] : [],
  ].flat();
  scene.entities.push(
    {
      keys: { classname: "func_rotating", ...keys, speed: 24, spawnflags: 65 },
      boxes: [{ from: [x - 4, y - 4, 108], to: [x + 4, y + 4, 116], skin: "ORIGIN" }],
      solids: shard(at, 30, [50, 186], t, cut),
    },
    { keys: { classname: "func_illusionary", ...keys, skin: -1, zhlt_noclip: 1 }, solids: beside },
  );
}

/** What the players defend: a crystal that turns in its niche. */
export function crystal(scene: Scene, f: Frame, skin: GateSkin, foot: Paints): void {
  const deep = 2 * CELL;
  opening(scene, f, deep, skin);
  runes(scene, f, GLOW.green);
  const at = moved(f, 0, -56);
  scene.detail.push(
    column(at, 8, 62, 56, [0, 14], foot),
    column(at, 8, 46, 40, [14, 34], foot),
    column(at, 8, 52, 52, [34, 42], foot),
  );
  for (const look of CRYSTAL_LOOKS) crystalPieces(scene, at, look);
  for (const [spot, colour] of [
    [place(at, [0, 40, 130]), "70 255 180 170"],
    [place(f, [0, 70, 110]), "80 255 190 110"],
  ] as const)
    scene.entities.push({
      keys: { classname: "light", origin: spot.join(" "), _light: colour, style: CRYSTAL_LIGHT.style },
    });
}
