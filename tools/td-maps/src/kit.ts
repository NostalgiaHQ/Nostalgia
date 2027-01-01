// Pieces any look can use: cloths and pennants over the way, lanterns, crates, barrels, awnings.
import type { Point, Solid } from "./mapFile.ts";
import { FROND, GLOW } from "./ownTextures.ts";
import type { Scene } from "./scene.ts";
import { box, column, type Frame, frame, moved, type Paint, type Paints, place, type Random, solid } from "./solids.ts";

/** A cloth hung over the way, from one wall to the other, sagging in the middle. */
export function cloth(
  f: Frame,
  span: number,
  wide: number,
  [high, sag]: readonly [number, number],
  paint: Paint,
): Solid[] {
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
export function garland(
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
    return solid(f, [...end(o0, z0), ...end(o1, z1)], { side: "DRKMTLT_BORD10", bottom: "NULL" });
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

/** A wall lamp on an iron arm, and its light. */
export function lamp(scene: Scene, f: Frame, a: number, z: number, body: Paints, light?: string): void {
  scene.detail.push(
    box(f, [a - 2, a + 2], [0, 22], [z + 18, z + 21], "DRKMTLT_BORD10"),
    box(f, [a - 6, a + 6], [15, 27], [z - 6, z + 14], body),
    column(moved(f, a, 21), 4, 10, 0, [z + 14, z + 22], "DRKMTLT_BORD10"),
  );
  if (light) scene.light(place(f, [a, 34, z]), light);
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

/** A few crates, leaning on each other. */
export function crates(
  at: Point,
  roll: Random,
  kinds: readonly (readonly [side: string, top: string, size: number])[],
): Solid[] {
  const [first, second, third] = [roll.of(kinds), roll.of(kinds), roll.of(kinds)];
  const turn = roll.between(-12, 12);
  const beside = first[2] / 2 + second[2] / 2 + 6;
  return [
    crate(at, turn, first[2], first[0], first[1]),
    crate(
      [at[0] + beside, at[1] + roll.between(-14, 14), at[2]],
      roll.between(-25, 25),
      second[2],
      second[0],
      second[1],
    ),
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

/** A palm: a leaning trunk in rings, and leaves that bend down. Two kinds, each made once. */
export function palmTree(scene: Scene, at: Point, tall: "low" | "high", yaw: number): void {
  scene.copy(`palm_${tall}`, at, yaw, () => {
    const height = tall === "low" ? 236 : 460;
    const rings = tall === "low" ? 2 : 3;
    const bark: Paints = { side: "WoodCrateLidSm", top: "NULL", bottom: "NULL" };
    const foot = frame([0, 0, 0], 0);
    const bend = (i: number) => (i / rings) ** 2 * height * 0.16;
    const trunk = Array.from({ length: rings }, (_, i) =>
      column(moved(foot, 0, bend(i + 0.5), (i / rings) * height), 5, 11 - i, 9 - i, [0, height / rings + 1], bark),
    );
    const crown = place(foot, [0, bend(rings), height - 4]);
    const leaves = 6;
    return [
      ...trunk,
      ...Array.from({ length: leaves }, (_, i) => {
        const f = frame(crown, (360 / leaves) * i + (i % 3) * 7);
        // Every other leaf starts higher, so that they don't cut into each other.
        let [o, z] = [7, i % 2 ? 4 : 16];
        return (
          [
            [0.1 + (i % 3) * 0.06, 74],
            [0.95, 84],
          ] as const
        ).map(([fall, long], step) => {
          const [o1, z1] = [o + long * Math.cos(fall), z - long * Math.sin(fall)];
          const edge = (x: number, y: number): Point[] =>
            [-27, 27].flatMap((a): Point[] => [
              [a, x, y],
              [a, x, y + 0.5],
            ]);
          const paint: Paint = { t: FROND.t, fit: FROND.size, part: [step / 2, (step + 1) / 2] };
          const leaf = solid(f, [...edge(o, z), ...edge(o1, z1)], {
            front: paint,
            top: paint,
            bottom: paint,
            side: "NULL",
          });
          [o, z] = [o1, z1];
          return leaf;
        });
      }).flat(),
    ];
  });
}
