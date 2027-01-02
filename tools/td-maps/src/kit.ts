// Pieces any look can use: cloths and pennants over the way, lanterns, crates, barrels, awnings.
import type { Point, Solid } from "./mapFile.ts";
import { FROND, GLOW, LEAVES } from "./ownTextures.ts";
import { allBehind, CORNICE, type Scene } from "./scene.ts";
import {
  box,
  column,
  type Frame,
  frame,
  leaning,
  moved,
  type Paint,
  type Paints,
  place,
  type Random,
  solid,
} from "./solids.ts";

const IRON = "DRKMTLT_BORD10";

/**
 * What holds the end of a cloth or a rope at a wall, `high` up and `half` to each side: iron hooks where the wall is tall
 * enough, posts bolted to its front where it is lower, and posts from the ground at a yard. A cloth gets a rod between them.
 * Gives how far out of the wall the end hangs, and what holds it. Throws at an opening or over the floor, where nothing could hold it.
 */
function tie(scene: Scene, f: Frame, half: number, high: number, wood: Paint): [out: number, parts: Solid[]] {
  const walls = allBehind(scene, f, -half, half);
  const wrong = walls.find(({ mark }) => !/[1-9,]/.test(mark));
  if (wrong) throw new Error(`nothing to tie a cloth to at ${f.at.join(" ")}: "${wrong.mark}"`);
  const yard = walls.some(({ mark }) => mark === ",");
  const low = Math.min(...walls.filter(({ mark }) => mark !== ",").map(({ tall }) => tall));
  const hooked = !yard && low - CORNICE - 8 >= high;
  const out = yard ? -8 : hooked ? 6 : 15;
  const parts: Solid[] = [];
  for (const a of half ? [-half, half] : [0]) {
    if (hooked) parts.push(box(f, [a - 2, a + 2], [0, out + 3], [high - 3, high + 4], IRON));
    else if (yard) parts.push(box(f, [a - 4, a + 4], [out - 4, out + 4], [0, high + 12], wood));
    else {
      parts.push(box(f, [a - 4, a + 4], [out - 4, out + 4], [low - 68, high + 12], wood));
      for (const z of [low - 60, low - 34]) parts.push(box(f, [a - 6, a + 6], [0, out + 5], [z, z + 5], IRON));
    }
  }
  if (half) parts.push(box(f, [-half - 6, half + 6], [out - 2, out + 2], [high - 2, high + 2], wood));
  return [out, parts];
}

/** Both walls a span goes between: `f` stands at the foot of the first and faces the other, `span` away. */
function tied(
  scene: Scene,
  f: Frame,
  span: number,
  half: number,
  high: number,
  wood: Paint,
): [from: Frame, long: number, ends: Solid[]] {
  const across: Frame = {
    at: place(f, [0, span, 0]),
    along: [-f.along[0], -f.along[1]],
    out: [-f.out[0], -f.out[1]],
  };
  const [[near, one], [far, other]] = [tie(scene, f, half, high, wood), tie(scene, across, half, high, wood)];
  return [moved(f, 0, near), span - near - far, [...one, ...other]];
}

/** A cloth over the way, held at both walls. */
export function hangCloth(
  scene: Scene,
  f: Frame,
  span: number,
  wide: number,
  [high, sag]: readonly [number, number],
  paint: Paint,
  wood: Paint,
): void {
  const [from, long, ends] = tied(scene, f, span, wide / 2, high, wood);
  scene.must("a cloth", [...ends, ...cloth(from, long, wide, [high, sag], paint)]);
}

/** A rope with flags or lanterns over the way, tied at both walls. */
export function hangGarland(
  scene: Scene,
  f: Frame,
  span: number,
  [high, sag]: readonly [number, number],
  paints: readonly Paint[],
  kind: "flags" | "lanterns",
  wood: Paint,
): void {
  const [from, long, ends] = tied(scene, f, span, 0, high, wood);
  scene.must("a garland", [...ends, ...garland(from, long, [high, sag], paints, kind)]);
}

/** A cloth hung over the way, from one wall to the other, sagging in the middle. */
function cloth(f: Frame, span: number, wide: number, [high, sag]: readonly [number, number], paint: Paint): Solid[] {
  const parts = 5;
  const at = (i: number) => {
    const t = i / parts;
    return [t * span, high - sag * 4 * t * (1 - t)] as const;
  };
  return Array.from({ length: parts }, (_, i) => {
    const [[o0, z0], [o1, z1]] = [at(i), at(i + 1)];
    const edge = (o: number, z: number): Point[] =>
      [-wide / 2, wide / 2].flatMap((a): Point[] => [
        [a, o, z],
        [a, o, z + 2],
      ]);
    return solid(f, [...edge(o0, z0), ...edge(o1, z1)], paint);
  });
}

/** A line with little flags, or with lanterns. */
function garland(
  f: Frame,
  span: number,
  [high, sag]: readonly [number, number],
  paints: readonly Paint[],
  kind: "flags" | "lanterns",
): Solid[] {
  const at = (t: number): readonly [number, number] => [t * span, high - sag * 4 * t * (1 - t)];
  const parts = 4;
  const line = Array.from({ length: parts }, (_, i) => {
    const [[o0, z0], [o1, z1]] = [at(i / parts), at((i + 1) / parts)];
    const end = (o: number, z: number): Point[] => [
      [-0.9, o, z],
      [0.9, o, z],
      [0, o, z + 1.6],
    ];
    return solid(f, [...end(o0, z0), ...end(o1, z1)], { side: IRON, bottom: "NULL" });
  });
  const count = Math.round(span / (kind === "flags" ? 56 : 96));
  const hung = Array.from({ length: count }, (_, i) => {
    const [o, z] = at((i + 0.5) / count);
    const paint = paints[i % paints.length]!;
    if (kind === "lanterns") return box(f, [-5, 5], [o - 5, o + 5], [z - 15, z], { side: paint, top: "NULL" });
    const corners = [-0.4, 0.4].flatMap((a): Point[] => [
      [a, o - 11, z],
      [a, o + 11, z],
      [a, o, z - 24],
    ]);
    return solid(f, corners, { side: paint, top: "NULL" });
  });
  return [...line, ...hung];
}

/** A wall lamp on an iron arm, and its light, if there is room for it. */
export function lamp(scene: Scene, f: Frame, a: number, z: number, body: Paints, light?: string): void {
  const hung = scene.put("a lamp", [
    box(f, [a - 2, a + 2], [0, 22], [z + 18, z + 21], IRON),
    box(f, [a - 6, a + 6], [15, 27], [z - 6, z + 14], body),
    column(moved(f, a, 21), 4, 10, 0, [z + 14, z + 22], IRON),
  ]);
  if (hung && light) scene.light(place(f, [a, 34, z]), light);
}

/** A sloped cover over a shop front, on two struts. */
export function awning(f: Frame, [a0, a1]: readonly [number, number], z: number, deep: number, paint: Paint): Solid[] {
  const edge = (o: number, low: number, thick: number): Point[] =>
    [a0, a1].flatMap((a): Point[] => [
      [a, o, low],
      [a, o, low + thick],
    ]);
  const strut = (a: number) =>
    solid(
      f,
      [a - 1.5, a + 1.5].flatMap((x): Point[] => [
        [x, 0, z - 40],
        [x, 0, z - 36],
        [x, deep - 4, z - 27],
        [x, deep - 4, z - 23],
      ]),
      "drkWood",
    );
  return [
    solid(f, [...edge(0, z, 2), ...edge(deep, z - 26, 2)], paint),
    box(f, [a0, a1], [deep - 1, deep + 1], [z - 36, z - 24], paint),
    strut(a0 + 8),
    strut(a1 - 8),
  ];
}

export const crate = (at: Point, yaw: number, size: number, side: string, top: string): Solid => {
  const fit = [size > 48 ? 128 : 64, size > 48 ? 128 : 64] as const;
  return box(frame(at, yaw), [-size / 2, size / 2], [-size / 2, size / 2], [0, size], {
    side: { t: side, fit },
    top: { t: top, fit },
  });
};

/** A few crates: two beside each other and one on top. */
export function crates(
  at: Point,
  roll: Random,
  kinds: readonly (readonly [side: string, top: string, size: number])[],
): Solid[] {
  const [first, second, third] = [roll.of(kinds), roll.of(kinds), roll.of(kinds)];
  const [turn, other] = [roll.between(-12, 12), roll.between(-25, 25)];
  // How far a turned one reaches to its side.
  const reach = (size: number, by: number) => {
    const angle = (Math.abs(by) * Math.PI) / 180;
    return (size / 2) * (Math.cos(angle) + Math.sin(angle));
  };
  const beside = reach(first[2], turn) + reach(second[2], other) + 1;
  return [
    crate(at, turn, first[2], first[0], first[1]),
    crate([at[0] + beside, at[1] + roll.between(-14, 14), at[2]], other, second[2], second[0], second[1]),
    crate(
      [at[0] + roll.between(-6, 6), at[1], at[2] + first[2]],
      roll.between(0, 60),
      third[2] * 0.7,
      third[0],
      third[1],
    ),
  ];
}

export const barrel = (at: Point, side: string, top: string, wide = 17, tall = 44): Solid[] => {
  const f = frame(at, 0);
  const paints = { side, top };
  return [
    column(f, 8, wide * 0.84, wide, [0, tall / 2], paints),
    column(f, 8, wide, wide * 0.84, [tall / 2, tall], paints),
  ];
};

/** A clay pot, with room for a plant. */
export function pot(at: Point, size: number, clay: Paint, earth: Paint): Solid[] {
  const f = frame(at, 0);
  return [
    column(f, 8, size * 0.6, size, [0, size * 1.1], { side: clay, top: earth }),
    column(f, 8, size * 1.1, size * 1.1, [size * 1.1, size * 1.35], { side: clay, top: earth }),
  ];
}

/** A burning bowl on a post. */
export function brazier(scene: Scene, at: Point, stone: Paints, tall = 52): void {
  const f = frame(at, 0);
  scene.detail.push(
    column(f, 6, 14, 10, [0, 8], stone),
    column(f, 6, 6, 6, [8, tall - 12], stone),
    column(f, 6, 7, 17, [tall - 12, tall], stone),
    column(f, 6, 12, 12, [tall, tall + 3], GLOW.warm),
  );
  scene.sprite("sprites/fire.spr", [at[0], at[1], at[2] + tall + 26], { scale: 0.45, framerate: 15 });
  scene.light([at[0], at[1], at[2] + tall + 30], "255 150 60 170");
}

/** The palms: how tall, in how many rings, how long the two halves of a leaf are and how wide. */
const PALMS = {
  low: { height: 176, rings: 3, leaf: [40, 46], wide: 19 },
  high: { height: 460, rings: 4, leaf: [74, 84], wide: 27 },
} as const;
/** How far a palm leans over, of its height. */
const LEAN = 0.16;
/** How far the two halves of a leaf fall. */
const FALL = [0.1, 0.95] as const;

/**
 * A palm: a leaning trunk in rings, and leaves that bend down. Two kinds, each made once. `at` is the ground under the
 * middle of its leaves, which need the room: the trunk comes up beside it, on the side it leans away from.
 */
export function palmTree(scene: Scene, [x, y, z]: Point, tall: "low" | "high", yaw: number): void {
  const { height, rings, leaf, wide } = PALMS[tall];
  const angle = (yaw * Math.PI) / 180;
  const lean = height * LEAN;
  const bend = (i: number) => (i / rings) ** 2 * lean;
  const spot: Point = [x - Math.cos(angle) * lean, y - Math.sin(angle) * lean, z];
  const around = (reach: number, by: number, low: number, high: number) => ({
    low: [spot[0] + Math.cos(angle) * by - reach, spot[1] + Math.sin(angle) * by - reach, z + low] as Point,
    high: [spot[0] + Math.cos(angle) * by + reach, spot[1] + Math.sin(angle) * by + reach, z + high] as Point,
  });
  const reach = 7 + leaf[0] + leaf[1] * Math.cos(FALL[1]) + 4;
  scene.reserve("a palm", [
    ...Array.from({ length: rings }, (_, i) =>
      around(
        11 + (bend(i + 1) - bend(i)) / 2,
        (bend(i) + bend(i + 1)) / 2,
        (i / rings) * height,
        ((i + 1) / rings) * height,
      ),
    ),
    around(reach, lean, height - leaf[0] * 0.25 - leaf[1] * Math.sin(FALL[1]), height + 16),
  ]);
  scene.copy(`palm_${tall}`, spot, yaw, () => {
    const bark: Paints = { side: "WoodCrateLidSm", top: "NULL", bottom: "NULL" };
    const foot = frame([0, 0, 0], 0);
    // Each ring of the trunk starts where the one below it ends, as wide.
    const joint = (i: number) => [[0, bend(i), (i / rings) * height] as Point, 11 - (4 * i) / rings] as const;
    const trunk = Array.from({ length: rings }, (_, i) => leaning(foot, 6, joint(i), joint(i + 1), bark));
    const crown = place(foot, [0, lean, height - 4]);
    const leaves = 6;
    return [
      ...trunk,
      ...Array.from({ length: leaves }, (_, i) => {
        const f = frame(crown, (360 / leaves) * i + (i % 3) * 7);
        // Every other leaf starts higher, so that they don't cut into each other.
        let [o, up] = [7, i % 2 ? 4 : 16];
        return (
          [
            [FALL[0] + (i % 3) * 0.06, leaf[0]],
            [FALL[1], leaf[1]],
          ] as const
        ).map(([fall, long], step) => {
          const [o1, up1] = [o + long * Math.cos(fall), up - long * Math.sin(fall)];
          const edge = (out: number, high: number): Point[] =>
            [-wide, wide].flatMap((a): Point[] => [
              [a, out, high],
              [a, out, high + 0.5],
            ]);
          const paint: Paint = { t: FROND.t, fit: FROND.size, part: [step / 2, (step + 1) / 2] };
          const half = solid(f, [...edge(o, up), ...edge(o1, up1)], {
            front: paint,
            top: paint,
            bottom: paint,
            side: "NULL",
          });
          [o, up] = [o1, up1];
          return half;
        });
      }).flat(),
    ];
  });
}

/** Sheets of leaves that cross in one upright line: every sheet more would cut all the others up. */
const crossed = (wide: number, [low, high]: readonly [number, number]): Solid[] =>
  [30, 90, 150].map((turn, i) =>
    box(
      frame([0, 0, 0], turn),
      [-0.25, 0.25],
      [-wide * (1 - i * 0.08), wide * (1 - i * 0.08)],
      [low, high * (1 + i * 0.03)],
      {
        side: { t: LEAVES.t, fit: LEAVES.size },
        front: "NULL",
        back: "NULL",
        top: "NULL",
        bottom: "NULL",
      },
    ),
  );

/** A bush, if there is room for it. Made once. */
export function bush(scene: Scene, at: Point, yaw: number): boolean {
  const [wide, tall] = [36, 52];
  const room = {
    low: [at[0] - wide, at[1] - wide, at[2]] as Point,
    high: [at[0] + wide, at[1] + wide, at[2] + tall] as Point,
  };
  if (!scene.offer("a bush", [room])) return false;
  scene.copy("bush", at, yaw, () => crossed(wide, [-6, tall]));
  return true;
}

/** A jungle tree with a broad crown, for the land outside. Made once. */
export function jungleTree(scene: Scene, at: Point, yaw: number, bark: Paint): void {
  scene.copy("jungle", at, yaw, () => [
    // The sheets go through the trunk's edges, so they don't cut its sides.
    column(frame([0, 0, 0], 0), 6, 16, 9, [0, 200], { side: bark, top: "NULL", bottom: "NULL" }),
    ...crossed(150, [112, 310]),
  ]);
}

/** Leaves hanging down a wall from `z`, over whatever is there. */
export const vines = (
  scene: Scene,
  f: Frame,
  a: number,
  z: number,
  wide: number,
  tall: number,
  picture: Paint,
): void => {
  scene.masked.push(
    box(f, [a - wide / 2, a + wide / 2], [3, 3.5], [z - tall, z], {
      front: picture,
      side: "NULL",
      back: "NULL",
      top: "NULL",
      bottom: "NULL",
    }),
  );
};
