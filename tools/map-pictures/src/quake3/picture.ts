// A picture of an id Tech 3 map, seen as the Counter-Strike ones are (../pictures.ts): from above at an angle, turned to
// fill the frame, painted with its own images and lit by its own lightmaps.
import { angledCamera, bestYaw, type Camera } from "../camera";
import { LOOK } from "../pictures";
import { type Frame, viewBounds } from "../raster";
import { dot, type Vec3 } from "../vector";
import { LIGHTMAP, type Quake3Map, type Surface, type Triangle } from "./bsp";
import { type Image, loadImage } from "./images";
import type { GameFiles } from "./pk3";
import { readShaders, type Shader } from "./shaders";

/** What a surface whose image is nowhere to be found shows. */
const UNPAINTED: Image = { width: 1, height: 1, pixels: new Uint8Array([120, 116, 108, 255]) };

/** How much the game brightens a map's light. */
const BRIGHTER = 4;
/** The least light a picture shows, so a dark corner is still a place. */
const LEAST = 0.22;
/** How far below the lowest place players start from a picture still looks: a tower's foot may be far under it. */
const BELOW = 300;
/** Skies and plain black, which some maps paint on walls around them: no part of the place. */
const BACKDROP = /(^|\/)(skies\/|black(\.|$))/;

type Painted = { surface: Surface; image: Image; holes: boolean };

/** Every shader the game's scripts describe. */
export const gameShaders = (files: GameFiles): Map<string, Shader> =>
  new Map(
    files.names
      .filter((name) => /^scripts\/[^/]+\.shader$/.test(name))
      .flatMap((name) => [...readShaders(new TextDecoder("latin1").decode(files.read(name)))]),
  );

/** The height of the lowest place players start from. */
const lowestStart = (map: Quake3Map): number =>
  Math.min(
    ...map.entities
      .filter((thing) => /^(info_player_|team_CTF_)/.test(thing.classname ?? ""))
      .map((thing) => Number(thing.origin?.split(" ")[2] ?? 0)),
  );

/** The surfaces a picture shows, each with its image; `missing` names the images that the game's files lack. */
async function paint(map: Quake3Map, files: GameFiles, shaders: ReadonlyMap<string, Shader>) {
  const images = new Map<string, Image | undefined>();
  const painted: Painted[] = [];
  const lowest = lowestStart(map) - BELOW;
  for (const whole of [...map.flat, ...map.shaped]) {
    const shader = shaders.get(whole.shader);
    const name = shader?.image ?? whole.shader;
    if (shader?.faint || BACKDROP.test(name)) continue;
    const surface = { ...whole, triangles: whole.triangles.filter((three) => three.some(({ at }) => at[2] >= lowest)) };
    if (!surface.triangles.length) continue;
    if (!images.has(name)) images.set(name, await loadImage(files, name));
    painted.push({ surface, image: images.get(name) ?? UNPAINTED, holes: shader?.holes ?? false });
  }
  return { painted, missing: [...images].filter(([, image]) => !image).map(([name]) => name) };
}

/** Whether a triangle shows the camera its front. */
const faces = (triangle: Triangle, camera: Camera): boolean =>
  triangle.reduce((sum, { normal }) => sum + dot(normal, camera.forward), 0) < -0.02;

/** The light at a place of a lightmap, or a corner's own, as the screen shows it: 1 leaves the image as it is. */
function light(map: Quake3Map, surface: Surface, u: number, v: number, own: Vec3, k: 0 | 1 | 2): number {
  let value = own[k];
  if (surface.lightmap >= 0) {
    const x = Math.min(LIGHTMAP - 1, Math.max(0, Math.floor(u * LIGHTMAP)));
    const y = Math.min(LIGHTMAP - 1, Math.max(0, Math.floor(v * LIGHTMAP)));
    value = (map.lightmaps[(surface.lightmap * LIGHTMAP * LIGHTMAP + y * LIGHTMAP + x) * 3 + k] ?? 64) * BRIGHTER;
  }
  return LEAST + (1 - LEAST) * Math.min(1, value / 255);
}

const wrap = (value: number, size: number): number =>
  Math.min(size - 1, Math.floor((value - Math.floor(value)) * size));

/** The map as the camera sees it, `width` pixels across. */
function draw(map: Quake3Map, painted: readonly Painted[], camera: Camera, width: number): Frame {
  const corners = painted.flatMap(({ surface }) =>
    surface.triangles.map((three) => ({ points: three.map((p) => p.at) })),
  );
  const [left, top, right, bottom] = viewBounds(corners, camera);
  const scale = width / (right - left);
  const height = Math.max(1, Math.ceil((bottom - top) * scale));
  const color = new Float32Array(width * height * 3);
  const depth = new Float32Array(width * height).fill(-Infinity);
  const covered = new Uint8Array(width * height);

  for (const { surface, image, holes } of painted) {
    for (const triangle of surface.triangles) {
      if (!faces(triangle, camera)) continue;
      const [a, b, c] = triangle;
      const [A, B, C] = triangle.map(
        ({ at }) =>
          [
            (dot(at, camera.right) - left) * scale,
            (-dot(at, camera.up) - top) * scale,
            -dot(at, camera.forward),
          ] as const,
      ) as [Vec3, Vec3, Vec3];
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      const maxX = Math.min(width - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= maxY; y++) {
        for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= maxX; x++) {
          const [px, py] = [x + 0.5, y + 0.5];
          const p = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area;
          const q = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area;
          const r = 1 - p - q;
          if (p < -1e-6 || q < -1e-6 || r < -1e-6) continue;
          const i = y * width + x;
          const z = p * A[2] + q * B[2] + r * C[2];
          if (z <= depth[i]!) continue;
          const s = wrap(a.picture[0] * p + b.picture[0] * q + c.picture[0] * r, image.width);
          const t = wrap(a.picture[1] * p + b.picture[1] * q + c.picture[1] * r, image.height);
          const from = (t * image.width + s) * 4;
          if (holes && image.pixels[from + 3]! < 128) continue;
          const u = a.light[0] * p + b.light[0] * q + c.light[0] * r;
          const v = a.light[1] * p + b.light[1] * q + c.light[1] * r;
          for (const k of [0, 1, 2] as const)
            color[i * 3 + k] = (image.pixels[from + k]! / 255) * light(map, surface, u, v, a.color, k);
          depth[i] = z;
          covered[i] = 1;
        }
      }
    }
  }
  return { width, height, color, covered };
}

/** A map's picture before it is scaled down, and the images that its files lack. */
export async function drawQuake3Map(
  map: Quake3Map,
  files: GameFiles,
  shaders: ReadonlyMap<string, Shader>,
  aspect: number,
): Promise<{ frame: Frame; missing: string[] }> {
  const { painted, missing } = await paint(map, files, shaders);
  if (!painted.length) throw new Error("the map has nothing to draw");
  const points = painted.flatMap(({ surface }) => surface.triangles.map((triangle) => triangle[0].at));
  const camera = angledCamera(bestYaw(points, LOOK.pitch, aspect, LOOK.yawStep), LOOK.pitch);
  return { frame: draw(map, painted, camera, LOOK.renderWidth), missing };
}
