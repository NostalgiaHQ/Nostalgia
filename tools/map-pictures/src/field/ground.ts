// The ground players walk, in fine steps: what ../adverts/reach finds every 32 units, filled in between. The field map
// draws its rooms, streets and walls from it.
import type { Collision } from "../adverts/collision";
import type { Vec3 } from "../vector";

/** How far apart the filled in places are, in game units. */
export const FINE = 8;
/** The most a player steps up, and how far down the ground may drop and still be the same ground. */
const STAIR = 18;
const DROP = 40;
/** Places closer than this over one another are one: a floor, not two. */
const LAYER = 24;

/**
 * The centres of a standing player everywhere they can walk from `places`, one for every FINE units. Doors and glass
 * are out of the way: a map shows the way through.
 */
export function walkedGround(map: Collision, places: readonly Vec3[]): Vec3[] {
  const [x0, y0, z0] = map.mins;
  const columns = Math.ceil((map.maxs[1] - y0) / FINE) + 2;
  const layers = Math.ceil((map.maxs[2] - z0) / LAYER) + 2;
  const seen = new Set<number>();
  const ground: Vec3[] = [];
  const stuck = (x: number, y: number, z: number) => map.stuck([x, y, z], true);
  const land = (x: number, y: number, z: number) => {
    const lowest = z - DROP;
    while (z > lowest && !stuck(x, y, z - 4)) z -= 4;
    return z > lowest ? z : null;
  };
  const add = (x: number, y: number, from: number) => {
    const z = land(x, y, from);
    if (z === null) return;
    const column = Math.round((x - x0) / FINE) * columns + Math.round((y - y0) / FINE);
    const key = column * layers + Math.round((z - z0) / LAYER);
    if (seen.has(key)) return;
    seen.add(key);
    ground.push([x, y, z]);
  };
  for (const [x, y, z] of places) if (!stuck(x, y, z)) add(x, y, z);
  // The list grows as it is walked.
  for (let i = 0; i < ground.length; i++) {
    const [x, y, z] = ground[i]!;
    for (const [dx, dy] of [
      [FINE, 0],
      [-FINE, 0],
      [0, FINE],
      [0, -FINE],
    ] as const) {
      for (let up = 0; up <= STAIR; up += 6) {
        if (stuck(x + dx, y + dy, z + up)) continue;
        add(x + dx, y + dy, z + up);
        break;
      }
    }
  }
  return ground;
}
