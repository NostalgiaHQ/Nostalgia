// The level as a player sees it, drawn on the CPU: what a poster looks like from where people stand, without the game.
import { angledCamera } from "../camera";
import type { Face, Level } from "../level";
import { type Frame as Picture, shade, texel } from "../raster";
import type { Texture } from "../textures";
import { dot, type Vec3 } from "../vector";
import { along, facing, type Frame, framePoint } from "./walls";

/** The texture name a poster's face has. */
export const POSTER = "nostalgia-poster";

/** A poster as a face of the level, at full brightness, as the game draws its sprite. */
export function posterFace(frame: Frame, texture: Pick<Texture, "width" | "height">): Face {
  const right = along(frame.yaw);
  const corner = framePoint(frame, -1, 1, 1);
  const [s, t] = [texture.width / frame.width, texture.height / frame.height];
  return {
    points: [corner, framePoint(frame, 1, 1, 1), framePoint(frame, 1, -1, 1), framePoint(frame, -1, -1, 1)],
    normal: facing(frame.yaw),
    texture: POSTER,
    axes: {
      s: [right[0] * s, right[1] * s, 0, -dot(corner, right) * s],
      t: [0, 0, -t, corner[2] * t],
    },
    light: null,
  };
}

export type Eye = {
  at: Vec3;
  /** Degrees anticlockwise from east, and above the horizon. */
  yaw: number;
  pitch: number;
};

const NEAR = 4;

type Corner = readonly [x: number, y: number, depth: number, s: number, t: number];

/** What an eye sees, `width` by `height` pixels and `fov` degrees across. */
export function look(
  level: Level,
  textures: ReadonlyMap<string, Texture>,
  eye: Eye,
  width: number,
  height: number,
  fov = 90,
): Picture {
  const { forward, right, up } = angledCamera(eye.yaw, -eye.pitch);
  const scale = width / 2 / Math.tan((fov * Math.PI) / 360);
  const color = new Float32Array(width * height * 3);
  const nearest = new Float32Array(width * height); // one over the depth: 0 is infinitely far
  const covered = new Uint8Array(width * height);
  for (const face of level.faces) {
    const first = face.points[0];
    if (!first || dot(face.normal, eye.at) <= dot(face.normal, first)) continue;
    const texture = textures.get(face.texture);
    const corners = clip(
      face.points.map((p) => {
        const d: Vec3 = [p[0] - eye.at[0], p[1] - eye.at[1], p[2] - eye.at[2]];
        return [dot(d, right), dot(d, up), dot(d, forward), texel(p, face.axes.s), texel(p, face.axes.t)] as const;
      }),
    ).map(
      ([x, y, z, s, t]) =>
        [width / 2 + (x * scale) / z, height / 2 - (y * scale) / z, 1 / z, s / z, t / z] as const satisfies Corner,
    );
    const A = corners[0];
    if (!A) continue;
    for (let k = 1; k + 1 < corners.length; k++) {
      const [B, C] = [corners[k]!, corners[k + 1]!];
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      const [x0, x1] = [Math.min(A[0], B[0], C[0]), Math.max(A[0], B[0], C[0])];
      const [y0, y1] = [Math.min(A[1], B[1], C[1]), Math.max(A[1], B[1], C[1])];
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(height - 1, Math.ceil(y1)); y++) {
        for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(width - 1, Math.ceil(x1)); x++) {
          const [px, py] = [x + 0.5, y + 0.5];
          const a = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area;
          const b = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area;
          const c = 1 - a - b;
          if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
          const i = y * width + x;
          const inverse = a * A[2] + b * B[2] + c * C[2];
          if (inverse <= nearest[i]!) continue;
          const s = (a * A[3] + b * B[3] + c * C[3]) / inverse;
          const t = (a * A[4] + b * B[4] + c * C[4]) / inverse;
          if (!shade(face, texture, level.lighting, s, t, color, i)) continue;
          nearest[i] = inverse;
          covered[i] = 1;
        }
      }
    }
  }
  return { width, height, color, covered };
}

/** The part of a face in front of the eye. */
function clip(points: readonly Corner[]): Corner[] {
  const out: Corner[] = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    if (p[2] >= NEAR) out.push(p);
    if (p[2] >= NEAR === q[2] >= NEAR) return;
    const t = (NEAR - p[2]) / (q[2] - p[2]);
    out.push(p.map((value, k) => value + (q[k]! - value) * t) as unknown as Corner);
  });
  return out;
}
