// What a map stops: where a standing player fits, and what blocks a line of sight. Read from the map file's own
// collision trees (hull 0 for points, hull 1 for a standing player), the world's and its solid brush entities'.
import { readEntities } from "@nostalgia/content";
import type { Vec3 } from "../vector";

export type Collision = {
  /** The lowest and highest corner of the world. */
  mins: Vec3;
  maxs: Vec3;
  /** Whether a standing player whose centre is here is stuck in something. With `open`, doors and glass are out of the way. */
  stuck(point: Vec3, open?: boolean): boolean;
  /** Whether a point is in the air (or water): not inside a wall, the sky or a solid entity. */
  clear(point: Vec3): boolean;
  /** Whether nothing solid is between two points. */
  sees(from: Vec3, to: Vec3): boolean;
  /** The boxes of the brush entities a player can see, moving parts and glass too. */
  parts: Box[];
  /** The boxes a player climbs or swims in. */
  climbs: Box[];
};

export type Box = { mins: Vec3; maxs: Vec3 };

const CONTENTS_SOLID = -2;
const CONTENTS_SKY = -6;

const SOLID =
  /^(func_(wall|wall_toggle|door|door_rotating|breakable|pushable|train|tracktrain|plat|platrot|rotating|button|rot_button|tank\w*|vehicle)|momentary_\w+)$/;
/** Solid only some of the time: a player opens or breaks them. */
const OPENS = /^(func_(wall_toggle|door|door_rotating|breakable|pushable)|momentary_door)$/;
const CLIMBS = /^(func_ladder|func_water)$/;
const UNSEEN = /^(trigger_|func_(buyzone|bomb_target|hostage_rescue|escapezone|vip_safetyzone|ladder)|env_|info_)/;

type Tree = { point: number; stand: number; origin: Vec3; box: Box; opens: boolean; opaque: boolean };

const vector = (text: string | undefined): Vec3 => {
  const [x = 0, y = 0, z = 0] = (text ?? "").trim().split(/\s+/).map(Number);
  return [x || 0, y || 0, z || 0];
};

export const inBox = (p: Vec3, { mins, maxs }: Box, pad: number | Vec3 = 0): boolean => {
  const [x, y, z] = typeof pad === "number" ? [pad, pad, pad] : pad;
  return (
    p[0] >= mins[0] - x &&
    p[0] <= maxs[0] + x &&
    p[1] >= mins[1] - y &&
    p[1] <= maxs[1] + y &&
    p[2] >= mins[2] - z &&
    p[2] <= maxs[2] + z
  );
};

export function readCollision(bsp: Uint8Array): Collision {
  const view = new DataView(bsp.buffer, bsp.byteOffset, bsp.byteLength);
  const lump = (index: number) => view.getInt32(4 + index * 8, true);
  const [planeLump, nodeLump, clipLump, leafLump, modelLump] = [lump(1), lump(5), lump(9), lump(10), lump(14)];
  const planeCount = view.getInt32(8 + 8, true) / 20;
  const planes = new Float32Array(planeCount * 4);
  for (let i = 0; i < planes.length; i++) {
    planes[i] = view.getFloat32(planeLump + Math.floor(i / 4) * 20 + (i % 4) * 4, true);
  }
  const side = (plane: number, x: number, y: number, z: number) =>
    planes[plane * 4]! * x + planes[plane * 4 + 1]! * y + planes[plane * 4 + 2]! * z - planes[plane * 4 + 3]!;

  const vec = (at: number): Vec3 => [
    view.getFloat32(at, true),
    view.getFloat32(at + 4, true),
    view.getFloat32(at + 8, true),
  ];
  const tree = (model: number, origin: Vec3, opens: boolean, opaque: boolean): Tree => {
    const at = modelLump + model * 64;
    const [low, high] = [vec(at), vec(at + 12)];
    const box = {
      mins: [low[0] + origin[0], low[1] + origin[1], low[2] + origin[2]] as const,
      maxs: [high[0] + origin[0], high[1] + origin[1], high[2] + origin[2]] as const,
    };
    return { point: view.getInt32(at + 36, true), stand: view.getInt32(at + 40, true), origin, box, opens, opaque };
  };

  const world = tree(0, [0, 0, 0], false, true);
  const solids: Tree[] = [];
  const parts: Box[] = [];
  const climbs: Box[] = [];
  for (const entity of readEntities(bsp)) {
    const model = Number(/^\*(\d+)$/.exec(entity.model ?? "")?.[1] ?? 0);
    const name = entity.classname ?? "";
    if (!model) continue;
    const seeThrough = !!entity.rendermode && entity.rendermode !== "0";
    const part = tree(model, vector(entity.origin), OPENS.test(name), !seeThrough);
    if (CLIMBS.test(name)) climbs.push(part.box);
    if (!UNSEEN.test(name)) parts.push(part.box);
    if (SOLID.test(name)) solids.push(part);
  }

  const contents = (head: number, x: number, y: number, z: number): number => {
    let node = head;
    while (node >= 0) {
      const at = nodeLump + node * 24;
      node = view.getInt16(at + (side(view.getInt32(at, true), x, y, z) >= 0 ? 4 : 6), true);
    }
    return view.getInt32(leafLump + (-1 - node) * 28, true);
  };
  const stands = (head: number, x: number, y: number, z: number): boolean => {
    let node = head;
    while (node >= 0) {
      const at = clipLump + node * 8;
      node = view.getInt16(at + (side(view.getInt32(at, true), x, y, z) >= 0 ? 4 : 6), true);
    }
    return node !== CONTENTS_SOLID && node !== CONTENTS_SKY;
  };
  const blocked = (node: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean => {
    while (node >= 0) {
      const at = nodeLump + node * 24;
      const plane = view.getInt32(at, true);
      const a = side(plane, ax, ay, az);
      const b = side(plane, bx, by, bz);
      if (a >= 0 === b >= 0) {
        node = view.getInt16(at + (a >= 0 ? 4 : 6), true);
        continue;
      }
      const t = a / (a - b);
      const [mx, my, mz] = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
      if (blocked(view.getInt16(at + (a >= 0 ? 4 : 6), true), ax, ay, az, mx, my, mz)) return true;
      node = view.getInt16(at + (a >= 0 ? 6 : 4), true);
      [ax, ay, az] = [mx, my, mz];
    }
    const what = view.getInt32(leafLump + (-1 - node) * 28, true);
    return what === CONTENTS_SOLID || what === CONTENTS_SKY;
  };

  /** Half a standing player's size, which hull 1 adds to every solid. */
  const PLAYER: Vec3 = [17, 17, 37];
  return {
    mins: world.box.mins,
    maxs: world.box.maxs,
    parts,
    climbs,
    stuck: (p, open = false) =>
      !stands(world.stand, p[0], p[1], p[2]) ||
      solids.some(
        (s) =>
          !(open && s.opens) &&
          inBox(p, s.box, PLAYER) &&
          !stands(s.stand, p[0] - s.origin[0], p[1] - s.origin[1], p[2] - s.origin[2]),
      ),
    clear: (p) => {
      const what = contents(world.point, p[0], p[1], p[2]);
      return (
        what !== CONTENTS_SOLID &&
        what !== CONTENTS_SKY &&
        !solids.some(
          (s) =>
            inBox(p, s.box) &&
            contents(s.point, p[0] - s.origin[0], p[1] - s.origin[1], p[2] - s.origin[2]) === CONTENTS_SOLID,
        )
      );
    },
    sees: (a, b) => {
      if (blocked(world.point, a[0], a[1], a[2], b[0], b[1], b[2])) return false;
      return !solids.some((s) => {
        if (!s.opaque) return false;
        for (let k = 0; k < 3; k++) {
          if (Math.max(a[k]!, b[k]!) < s.box.mins[k]! || Math.min(a[k]!, b[k]!) > s.box.maxs[k]!) return false;
        }
        const [x, y, z] = s.origin;
        return blocked(s.point, a[0] - x, a[1] - y, a[2] - z, b[0] - x, b[1] - y, b[2] - z);
      });
    },
  };
}
