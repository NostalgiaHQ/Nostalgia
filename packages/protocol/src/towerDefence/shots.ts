// Whom a turret's shot hits besides the creature it is aimed at. The plugin does the same (turret_shoots).
import { TURRETS, type TurretKind } from "./rules.ts";

export type Mark = { x: number; y: number };

/** Everyone a shot hits, its target first. `reach` is the turret's at its level. */
export function struck<T extends Mark>(
  kind: TurretKind,
  from: Mark,
  target: T,
  herd: readonly T[],
  reach: number,
): readonly T[] {
  const { splash, jumps, jump, pierce, cone } = TURRETS[kind];
  const others = herd.filter((each) => each !== target);
  const near = (a: Mark, b: Mark) => Math.hypot(a.x - b.x, a.y - b.y);
  if (splash) return [target, ...others.filter((each) => near(each, target) <= splash)];
  if (jumps) {
    const hit = [target];
    while (hit.length <= jumps) {
      const last = hit.at(-1)!;
      const next = others
        .filter((each) => !hit.includes(each) && near(each, last) <= jump)
        .toSorted((a, b) => near(a, last) - near(b, last))[0];
      if (!next) break;
      hit.push(next);
    }
    return hit;
  }
  if (!pierce && !cone) return [target];
  const far = near(target, from) || 1;
  const [dx, dy] = [(target.x - from.x) / far, (target.y - from.y) / far];
  const inIt = (each: Mark) => {
    const [x, y] = [each.x - from.x, each.y - from.y];
    const [ahead, aside] = [x * dx + y * dy, Math.abs(x * dy - y * dx)];
    if (ahead <= 0 || Math.hypot(x, y) > reach) return false;
    return pierce ? aside <= pierce : aside <= ahead * Math.tan((cone * Math.PI) / 180);
  };
  return [target, ...others.filter(inIt)];
}
