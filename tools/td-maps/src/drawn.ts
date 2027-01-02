// What the engine has to draw of a compiled map from each place a player can stand: of everything the visibility data
// lets through, the faces turned towards them and inside their view, looking eight ways. The heaviest view sets the
// frame rate, so the compile prints it and holds each map to a budget.
import { readEntities } from "@nostalgia/content";
import type { Plan } from "@nostalgia/protocol/towerDefence";
import { CELL, corner, heightOf, isFloor } from "@nostalgia/protocol/towerDefence";
import type { Vec3 } from "../../map-pictures/src/vector.ts";

/**
 * The most any view may draw. Counter-Strike's own maps reach 500 to 850 and ours are wider and richer; the first dust map
 * was at 8,000 before its streets were closed off from each other.
 */
export const BUDGET = 4200;

/**
 * How many things of its own (pieces of decoration, models, sprites) a map should have in sight of one place at most: the
 * server sends each of them to the player, beside creatures and turrets. The Borderworld had 157 in sight of everywhere at
 * first, and in the game most of them were gone as soon as a player was moved. td_aztec has 154, but from a few spots only.
 */
export const MOST_SENT = 110;

/** `sent` is how many things of the map's own the server sends to a player there. */
export type View = { faces: number; at: Vec3; yaw: number; sent: number };
const LUMP = {
  planes: 1,
  vertices: 3,
  visibility: 4,
  nodes: 5,
  faces: 7,
  leaves: 10,
  marks: 11,
  edges: 12,
  surfedges: 13,
  models: 14,
};
/** Eyes on the floor, and on a rampart. */
const EYES = [64, 232];
/** Half the width of a wide screen's view. */
const HALF_VIEW = (53 * Math.PI) / 180;

/** Every other square of the floor, from the floor and from a rampart. */
export function places(plan: Plan): Vec3[] {
  const [left, top] = corner(plan);
  return Array.from({ length: plan.rows * plan.cols }, (_, i) => [i % plan.cols, Math.floor(i / plan.cols)] as const)
    .filter((cell) => cell.every((each) => each % 2 === 0) && isFloor(plan, cell))
    .flatMap(([col, row]) =>
      EYES.map((z): Vec3 => [left + (col + 0.5) * CELL, top - (row + 0.5) * CELL, heightOf(plan, [col, row]) + z]),
    );
}

export function views(bsp: Uint8Array, from: readonly Vec3[]): View[] {
  const data = new DataView(bsp.buffer, bsp.byteOffset, bsp.byteLength);
  const lump = (index: number) => data.getInt32(4 + index * 8, true);
  const size = (index: number) => data.getInt32(8 + index * 8, true);
  const int = (at: number) => data.getInt32(at, true);
  const short = (at: number) => data.getInt16(at, true);
  const word = (at: number) => data.getUint16(at, true);
  const real = (at: number) => data.getFloat32(at, true);
  // The world's own leaves, after the one for what is solid. Those of brush entities come behind them, in no list.
  const leafCount = int(lump(LUMP.models) + 52) + 1;

  const planeAt = (index: number) => {
    const at = lump(LUMP.planes) + index * 20;
    return [real(at), real(at + 4), real(at + 8), real(at + 12)] as const;
  };
  const leafAt = (point: Vec3): number => {
    let node = 0;
    while (node >= 0) {
      const at = lump(LUMP.nodes) + node * 24;
      const [x, y, z, far] = planeAt(int(at));
      node = short(at + (x * point[0] + y * point[1] + z * point[2] - far >= 0 ? 4 : 6));
    }
    return -1 - node;
  };
  /** The leaves a leaf sees. Without visibility data: all. */
  const seen = (leaf: number): number[] => {
    const offset = int(lump(LUMP.leaves) + leaf * 28 + 4);
    const all = Array.from({ length: leafCount - 1 }, (_, i) => i + 1);
    if (offset < 0 || !size(LUMP.visibility)) return all;
    const found: number[] = [];
    let at = lump(LUMP.visibility) + offset;
    for (let first = 1; first < leafCount;) {
      const bits = data.getUint8(at++);
      if (!bits) {
        first += data.getUint8(at++) * 8;
        continue;
      }
      for (let bit = 0; bit < 8; bit++) if (bits & (1 << bit) && first + bit < leafCount) found.push(first + bit);
      first += 8;
    }
    return found;
  };
  const faceCount = size(LUMP.faces) / 20;
  const shapes = Array.from({ length: faceCount }, (_, index) => {
    const at = lump(LUMP.faces) + index * 20;
    const turn = word(at + 2) ? -1 : 1;
    const plane = planeAt(word(at)).map((value) => value * turn);
    const points = Array.from({ length: short(at + 8) }, (_each, i): Vec3 => {
      const edge = int(lump(LUMP.surfedges) + (int(at + 4) + i) * 4);
      const vertex = lump(LUMP.vertices) + word(lump(LUMP.edges) + Math.abs(edge) * 4 + (edge < 0 ? 2 : 0)) * 12;
      return [real(vertex), real(vertex + 4), real(vertex + 8)];
    });
    return { plane, points };
  });

  // Brush entities: the faces of each where it stands (one that is turned counts as if it weren't).
  const pieces = readEntities(bsp).flatMap(
    ({ classname = "", model = "", origin = "0 0 0", renderamt, rendermode }) => {
      const index = Number(/^\*(\d+)$/.exec(model)?.[1] ?? 0);
      if (!index || /^(func_ladder|func_buyzone|trigger_)/.test(classname) || (rendermode && renderamt === "0"))
        return [];
      const from = lump(LUMP.models) + index * 64;
      const move = origin.split(" ").map(Number) as unknown as Vec3;
      const low = move.map((by, axis) => real(from + axis * 4) + by);
      const high = move.map((by, axis) => real(from + 12 + axis * 4) + by);
      return [{ move, low, high, first: int(from + 56), count: int(from + 60) }];
    },
  );
  const touches = (leaf: number, { low, high }: (typeof pieces)[number]) => {
    const from = lump(LUMP.leaves) + leaf * 28 + 8;
    return [0, 1, 2].every((axis) => short(from + axis * 2) <= high[axis]! && short(from + 6 + axis * 2) >= low[axis]!);
  };
  const moved = pieces.map(({ move, first, count }) => {
    const start = shapes.length;
    for (const { plane, points } of shapes.slice(first, first + count)) {
      const [x = 0, y = 0, up = 0, far = 0] = plane;
      shapes.push({
        plane: [x, y, up, far + x * move[0] + y * move[1] + up * move[2]],
        points: points.map((point): Vec3 => [point[0] + move[0], point[1] + move[1], point[2] + move[2]]),
      });
    }
    return Array.from({ length: count }, (_, i) => start + i);
  });

  // Models and sprites: no faces of the map's, but sent all the same.
  const points = readEntities(bsp).flatMap(({ classname = "", origin }) =>
    /^(cycler|env_sprite)/.test(classname) && origin ? [leafAt(origin.split(" ").map(Number) as unknown as Vec3)] : [],
  );

  const known = new Map<number, number[]>();
  const sentTo = new Map<number, number>();
  const found: View[] = [];
  for (const at of from) {
    const leaf = leafAt(at);
    let faces = known.get(leaf);
    if (!faces) {
      const through = new Set<number>();
      const visible = seen(leaf);
      let sent = points.filter((point) => visible.includes(point)).length;
      pieces.forEach((piece, i) => {
        if (!visible.some((other) => touches(other, piece))) return;
        sent++;
        for (const face of moved[i]!) through.add(face);
      });
      sentTo.set(leaf, sent);
      for (const other of visible) {
        const start = lump(LUMP.leaves) + other * 28;
        for (let i = 0; i < word(start + 22); i++) through.add(word(lump(LUMP.marks) + (word(start + 20) + i) * 2));
      }
      known.set(leaf, (faces = [...through]));
    }
    const towards = faces.filter((face) => {
      const [x = 0, y = 0, up = 0, far = 0] = shapes[face]!.plane;
      return x * at[0] + y * at[1] + up * at[2] > far;
    });
    for (let yaw = 0; yaw < 360; yaw += 45) {
      const sides = [-1, 1].map((side) => {
        const way = (yaw * Math.PI) / 180 + side * HALF_VIEW;
        return [-side * -Math.sin(way), -side * Math.cos(way)] as const;
      });
      const inside = towards.filter((face) =>
        sides.every(([x, y]) => shapes[face]!.points.some((p) => (p[0] - at[0]) * x + (p[1] - at[1]) * y > 0)),
      );
      found.push({ faces: inside.length, at, yaw, sent: sentTo.get(leaf) ?? 0 });
    }
  }
  return found.toSorted((a, b) => b.faces - a.faces);
}

export const mostSent = (all: readonly View[]): number => all.reduce((most, { sent }) => Math.max(most, sent), 0);

/** In words: the heaviest view, and the middle one. */
export function heaviest(all: readonly View[]): string {
  const [worst, middle] = [all[0], all[Math.floor(all.length / 2)]];
  if (!worst || !middle) return "no floor";
  return `draws ${worst.faces} faces at most (at ${worst.at.map(Math.round).join(" ")} looking ${worst.yaw}), ${middle.faces} in the middle; sends ${mostSent(all)} things at most`;
}

if (process.argv[1] === import.meta.filename) {
  const { readFileSync } = await import("node:fs");
  const { basename } = await import("node:path");
  const { readDrawing } = await import("./drawing.ts");
  for (const file of process.argv.slice(2)) {
    const bsp = readFileSync(file);
    const name = basename(file, ".bsp");
    // The game's own maps, to compare with: from where players start.
    const starts = () =>
      readEntities(bsp)
        .filter(({ classname }) => /^info_player|^info_target|^func_|^light$/.test(classname ?? ""))
        .flatMap(({ origin }) => (origin ? [origin.split(" ").map(Number) as unknown as Vec3] : []));
    console.log(name, heaviest(views(bsp, name.startsWith("td_") ? places(readDrawing(name).plan) : starts())));
  }
}
