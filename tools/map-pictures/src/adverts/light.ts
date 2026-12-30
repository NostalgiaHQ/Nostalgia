// How bright the wall behind a poster is, for the ninth number of a spot (spots.ini): the engine would light the poster
// like the floor under it instead.
import type { Face, Level } from "../level";
import { shade, texel } from "../raster";
import type { Texture } from "../textures";
import { dot, type Vec3 } from "../vector";
import { facing, type Frame, framePoint } from "./walls";

const WHITE: Texture = {
  width: 1,
  height: 1,
  pixels: new Uint8Array([0]),
  palette: new Uint8Array([255, 255, 255]),
};

/** Whether a point on a face's plane is within its edges, or on one. */
function onFace(face: Face, p: Vec3): boolean {
  let side = 0;
  return face.points.every((a, i) => {
    const b = face.points[(i + 1) % face.points.length]!;
    const [e, d] = [b.map((value, k) => value - a[k]!), p.map((value, k) => value - a[k]!)];
    const turn =
      (e[1]! * d[2]! - e[2]! * d[1]!) * face.normal[0] +
      (e[2]! * d[0]! - e[0]! * d[2]!) * face.normal[1] +
      (e[0]! * d[1]! - e[1]! * d[0]!) * face.normal[2];
    if (Math.abs(turn) < 0.5) return true;
    if (!side) side = Math.sign(turn);
    return Math.sign(turn) === side;
  });
}

/** The light of the wall behind a frame as the game shows it, 1 to 255, or null where the map has none for it. */
export function wallLight(level: Level, frame: Frame): number | null {
  const out = facing(frame.yaw);
  const behind = level.faces.filter(
    (face) =>
      face.light &&
      dot(face.normal, out) > 0.99 &&
      Math.abs(dot(face.normal, frame.centre) - dot(face.normal, face.points[0]!)) < 1,
  );
  const lights: number[] = [];
  const color = new Float32Array(3);
  for (const across of [-0.8, -0.4, 0, 0.4, 0.8]) {
    for (const up of [-0.8, 0, 0.8]) {
      const point = framePoint(frame, across, up, 0);
      const face = behind.find((candidate) => onFace(candidate, point));
      if (!face) continue;
      shade(face, WHITE, level.lighting, texel(point, face.axes.s), texel(point, face.axes.t), color, 0);
      lights.push((color[0]! + color[1]! + color[2]!) / 3);
    }
  }
  if (!lights.length) return null;
  const mean = lights.reduce((sum, value) => sum + value, 0) / lights.length;
  return Math.min(255, Math.max(1, Math.round(mean * 255)));
}
