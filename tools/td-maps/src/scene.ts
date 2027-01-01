// Gathers what a map is made of, and builds the parts that all looks share: the ground, the buildings' bulk, the walls no
// one sees that keep players on the floor, the sky, the creatures' portal and the crystal.
import { CELL, type Cell, corner, isFloor, markAt, rectangles } from "@nostalgia/protocol/towerDefence";
import { LINTEL, SILL } from "./arena.ts";
import { type Drawing, drawnAt, tallOf } from "./drawing.ts";
import type { Entity, Point, Solid } from "./mapFile.ts";
import { CRYSTAL, GLOW, PORTAL } from "./ownTextures.ts";
import { arch, box, column, type Frame, frame, moved, type Paint, type Paints, place } from "./solids.ts";

/** How far beyond the plan the world goes on, and how high and deep. */
export const SKIRT = 640;
const SKY = 1216;
const DEEP = 192;
/** The portal's and the crystal's openings. */
const GATE = { width: 256, spring: 72, top: 232, thick: 28 } as const;

/** A solid moved, its textures with it. */
const shifted = (sides: Solid, by: Point): Solid =>
  sides.map((side) => {
    const along = (axis: Point) => axis[0] * by[0] + axis[1] * by[1] + axis[2] * by[2];
    return {
      ...side,
      points: side.points.map((point) => point.map((value, i) => value + by[i]!)) as unknown as typeof side.points,
      shift: [side.shift[0] - along(side.u) / side.scale[0], side.shift[1] - along(side.v) / side.scale[1]],
    };
  });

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
  readonly drawing: Drawing;
  /** Roofs are only for pictures from above: no player gets to see one. */
  readonly roofs: boolean;
  private readonly shapes = new Map<string, number>();
  constructor(drawing: Drawing, roofs = false) {
    this.drawing = drawing;
    this.roofs = roofs;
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

export type Ground = {
  /** The middle of the way, its edges along the walls, yards, and the land around the map. */
  way: Paint;
  edge: Paint;
  yard: Paint;
  land: Paint;
  water?: { paint: Paint; down: number };
};

export function ground(scene: Scene, { way, edge, yard, land, water }: Ground): void {
  const { plan } = scene.drawing;
  const mark = (cell: Cell) => drawnAt(scene.drawing, cell);
  const beside = ([col, row]: Cell) =>
    [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => !isFloor(plan, [col + dx, row + dy])));
  const floor = (cell: Cell) => isFloor(plan, cell);
  scene.world.push(
    ...cover(scene, (cell) => floor(cell) && !beside(cell), -16, 0, way),
    ...cover(scene, (cell) => floor(cell) && beside(cell), -16, 0, edge),
    ...cover(scene, (cell) => mark(cell) === ",", -16, 0, yard),
    ...cover(scene, (cell) => !floor(cell) && !",~".includes(mark(cell)), -16, 0, land),
  );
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
export function enclose(scene: Scene): void {
  const { plan } = scene.drawing;
  const [west, north] = corner(plan);
  const [x, y] = [-west + SKIRT, north + SKIRT];
  const sky = (from: Point, to: Point) => scene.world.push(block(from, to, "SKY"));
  sky([-x - 16, -y - 16, SKY], [x + 16, y + 16, SKY + 16]);
  sky([-x - 16, -y - 16, -DEEP - 16], [x + 16, y + 16, -DEEP]);
  sky([-x - 16, -y, -DEEP], [-x, y, SKY]);
  sky([x, -y, -DEEP], [x + 16, y, SKY]);
  sky([-x - 16, -y - 16, -DEEP], [x + 16, -y, SKY]);
  sky([-x - 16, y, -DEEP], [x + 16, y + 16, SKY]);
  const closed = (cell: Cell) => !isFloor(plan, cell) && markAt(plan, cell) !== "w";
  scene.world.push(...cover(scene, closed, 0, SKY, "CLIP"));
  scene.world.push(...cover(scene, (cell) => markAt(plan, cell) === "w", LINTEL, SKY, "CLIP"));
}

/** Walls without their roof, which only pictures from above show. */
const roofed = (scene: Scene, paints: Paints): Paints =>
  scene.roofs || typeof paints === "string" || "t" in paints ? paints : { ...paints, top: "NULL" };

/** The bulk of each building, and of the walls players climb through. */
export function bulk(scene: Scene, paint: (mark: string) => Paints, sill: Paints, over = 2): void {
  const mark = (cell: Cell) => drawnAt(scene.drawing, cell);
  for (let tall = 1; tall <= 9; tall++)
    scene.world.push(
      ...cover(
        scene,
        (cell) => mark(cell) === String(tall),
        0,
        tallOf(String(tall)),
        roofed(scene, paint(String(tall))),
      ),
    );
  const opening = (cell: Cell) => mark(cell) === "w";
  scene.world.push(...cover(scene, opening, 0, SILL, sill));
  scene.world.push(...cover(scene, opening, LINTEL, tallOf(String(over)), roofed(scene, paint(String(over)))));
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
      keys: { classname: "func_illusionary", targetname: "td_portal", rendermode: 5, renderamt: amount, skin: -1 },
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
  const shard = (g: Frame, radius: number, [low, high]: readonly [number, number]): Solid[] => {
    const waist = low + (high - low) * 0.38;
    const flip = column({ ...g, at: [g.at[0], g.at[1], 0] }, 6, radius, 0, [waist, high], CRYSTAL);
    return [flip, column({ ...g, at: [g.at[0], g.at[1], 0] }, 6, 2, radius, [low, waist], CRYSTAL)];
  };
  const [x, y] = at.at;
  scene.entities.push({
    keys: {
      classname: "func_rotating",
      targetname: "td_crystal",
      speed: 24,
      spawnflags: 65,
      rendermode: 2,
      renderamt: 225,
    },
    boxes: [{ from: [x - 4, y - 4, 108], to: [x + 4, y + 4, 116], skin: "ORIGIN" }],
    solids: shard(at, 30, [50, 186]),
  });
  scene.entities.push({
    keys: { classname: "func_illusionary", targetname: "td_crystal", rendermode: 2, renderamt: 190, skin: -1 },
    solids: [...shard(moved(at, -46, 8), 11, [42, 92]), ...shard(moved(at, 44, -6), 13, [42, 104])],
  });
  scene.light(place(at, [0, 40, 130]), "70 255 180 170");
  scene.light(place(f, [0, 70, 110]), "80 255 190 110");
}
