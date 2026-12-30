// How bright a wall of a Quake III Arena map is, for the ninth number of a sign's spot: the sign is drawn that bright.
import { facing, type Frame, framePoint } from "../adverts/walls";
import { dot, type Vec3 } from "../vector";
import { LIGHTMAP, type Quake3Map, type Surface, type Triangle } from "./bsp";

/**
 * What a screen shows of a lightmap's pixel. The game doubles it twice: as it loads the map, where it dims a colour that
 * gets too bright as a whole, and as it draws, where each of the three stops at the brightest there is.
 */
const shown = (rgb: readonly number[]): number[] => {
  const doubled = rgb.map((value) => value * 2);
  const scale = Math.min(1, 255 / Math.max(...doubled, 1));
  return doubled.map((value) => Math.min(255, value * scale * 2));
};

/** How much each corner of a triangle counts at a point of its plane, or null outside it. */
function shares([a, b, c]: Triangle, normal: Vec3, p: Vec3): Vec3 | null {
  const area = (u: Vec3, v: Vec3, w: Vec3) => {
    const [x, y] = [
      [v[0] - u[0], v[1] - u[1], v[2] - u[2]],
      [w[0] - u[0], w[1] - u[1], w[2] - u[2]],
    ] as [Vec3, Vec3];
    return (
      (x[1] * y[2] - x[2] * y[1]) * normal[0] +
      (x[2] * y[0] - x[0] * y[2]) * normal[1] +
      (x[0] * y[1] - x[1] * y[0]) * normal[2]
    );
  };
  const whole = area(a.at, b.at, c.at);
  if (Math.abs(whole) < 1e-6) return null;
  const out: Vec3 = [area(p, b.at, c.at) / whole, area(a.at, p, c.at) / whole, area(a.at, b.at, p) / whole];
  return out.every((share) => share >= -0.001) ? out : null;
}

function lightAt(map: Quake3Map, surface: Surface, p: Vec3): number | null {
  if (surface.lightmap < 0) return null;
  for (const triangle of surface.triangles) {
    const share = shares(triangle, surface.normal, p);
    if (!share) continue;
    const pixel = (k: 0 | 1) => {
      const at = triangle.reduce((sum, corner, i) => sum + corner.light[k] * share[i]!, 0);
      return Math.min(LIGHTMAP - 1, Math.max(0, Math.floor(at * LIGHTMAP)));
    };
    const at = (surface.lightmap * LIGHTMAP * LIGHTMAP + pixel(1) * LIGHTMAP + pixel(0)) * 3;
    const pixels = map.lightmaps.subarray(at, at + 3);
    if (pixels.length < 3) return null;
    return shown([...pixels]).reduce((sum, value) => sum + value, 0) / 3;
  }
  return null;
}

/** The light of the wall behind a frame as the game shows it, 1 to 255, or null where the map has none for it. */
export function quake3WallLight(map: Quake3Map, frame: Frame): number | null {
  const out = facing(frame.yaw);
  const behind = map.flat.filter(({ normal, triangles }) => {
    const first = triangles[0]?.[0].at;
    return first && dot(normal, out) > 0.99 && Math.abs(dot(normal, frame.centre) - dot(normal, first)) < 1;
  });
  const lights: number[] = [];
  for (const across of [-0.8, -0.4, 0, 0.4, 0.8]) {
    for (const up of [-0.8, 0, 0.8]) {
      const point = framePoint(frame, across, up, 0);
      for (const surface of behind) {
        const light = lightAt(map, surface, point);
        if (light === null) continue;
        lights.push(light);
        break;
      }
    }
  }
  if (!lights.length) return null;
  const mean = lights.reduce((sum, value) => sum + value, 0) / lights.length;
  return Math.min(255, Math.max(1, Math.round(mean)));
}
