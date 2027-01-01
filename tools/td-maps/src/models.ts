// The models and sprites a map places, as faces the preview can draw: the game's own files, read and never copied.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseModel, TextureFlag } from "../../../apps/web/lib/game/model/mdl.ts";
import { poseBones, transform } from "../../../apps/web/lib/game/model/pose.ts";
import type { Face, TexAxes } from "../../map-pictures/src/level.ts";
import type { Texture } from "../../map-pictures/src/textures.ts";
import { cross, dot, normalize, type Vec3 } from "../../map-pictures/src/vector.ts";

type Placed = { model: string; at: Vec3; yaw: number; scale: number; sequence: number; frame: number };

/** A triangle's texture as the axes the renderer wants: s and t rise evenly over its plane. */
function axes(points: readonly Vec3[], st: readonly (readonly [number, number])[], normal: Vec3): TexAxes | undefined {
  const [a, b, c] = points as [Vec3, Vec3, Vec3];
  const e1: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [n1, n2] = [cross(e2, normal), cross(normal, e1)];
  const size = dot(e1, n1);
  if (Math.abs(size) < 1e-6) return undefined;
  const axis = (i: 0 | 1): readonly [number, number, number, number] => {
    const [d1, d2] = [(st[1]![i] - st[0]![i]) / size, (st[2]![i] - st[0]![i]) / size];
    const way = [0, 1, 2].map((k) => n1[k]! * d1 + n2[k]! * d2) as unknown as Vec3;
    return [...way, st[0]![i] - dot(way, a)];
  };
  return { s: axis(0), t: axis(1) };
}

export function modelFaces(
  entities: readonly Record<string, string>[],
  game: string,
): { faces: Face[]; textures: Map<string, Texture> } {
  const faces: Face[] = [];
  const textures = new Map<string, Texture>();
  const numbers = (text = "0 0 0") => text.split(" ").map(Number) as unknown as Vec3;
  const placed = entities
    .filter(({ model = "" }) => model.endsWith(".mdl"))
    .map(({ model = "", origin, angles, scale, sequence, frame }): Placed => ({
      model,
      at: numbers(origin),
      yaw: (numbers(angles)[1] * Math.PI) / 180,
      scale: Number(scale ?? 1) || 1,
      sequence: Number(sequence ?? 0),
      frame: Number(frame ?? 0),
    }));
  for (const name of new Set(placed.map(({ model }) => model))) {
    const file = ["cstrike", "valve"].map((each) => join(game, each, name)).find((path) => existsSync(path));
    if (!file) throw new Error(`no ${name} in the game folder`);
    const read = parseModel(readFileSync(file));
    // Some keep their textures in a file of their own beside them.
    const beside = [file.replace(/\.mdl$/, "T.mdl"), file.replace(/\.mdl$/, "t.mdl")].find((path) => existsSync(path));
    const painted = read.textures.length || !beside ? read : parseModel(readFileSync(beside));
    const model = { ...read, textures: painted.textures, skins: painted.skins };
    model.textures.forEach((texture, i) => {
      const masked = texture.flags & TextureFlag.Masked ? "{" : "";
      textures.set(`${masked}${name}/${i}`, texture);
    });
    for (const { at, yaw, scale, sequence, frame } of placed.filter((each) => each.model === name)) {
      const bones = poseBones(model, { sequence: model.sequences[sequence]?.name, frame });
      const [cos, sin] = [Math.cos(yaw) * scale, Math.sin(yaw) * scale];
      for (const { models } of model.bodyParts)
        for (const { vertices, vertexBones, meshes } of models.slice(0, 1))
          for (const { skin, corners } of meshes) {
            const index = model.skins[0]?.[skin] ?? skin;
            const texture = `${model.textures[index]!.flags & TextureFlag.Masked ? "{" : ""}${name}/${index}`;
            const corner = (i: number) => {
              const vertex = corners[i * 4]!;
              const [x, y, z] = transform(
                bones[vertexBones[vertex]!]!,
                vertices[vertex * 3]!,
                vertices[vertex * 3 + 1]!,
                vertices[vertex * 3 + 2]!,
              );
              const point: Vec3 = [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos, at[2] + z * scale];
              return { point, st: [corners[i * 4 + 2]!, corners[i * 4 + 3]!] as const };
            };
            for (let i = 0; i + 2 < corners.length / 4; i += 3) {
              const three = [corner(i), corner(i + 1), corner(i + 2)];
              const points = three.map(({ point }) => point);
              const across = cross(
                [0, 1, 2].map((k) => points[1]![k]! - points[0]![k]!) as unknown as Vec3,
                [0, 1, 2].map((k) => points[2]![k]! - points[0]![k]!) as unknown as Vec3,
              );
              if (Math.hypot(...across) < 1e-3) continue;
              const normal = normalize(across);
              const laid = axes(
                points,
                three.map(({ st }) => st),
                normal,
              );
              if (!laid) continue;
              // Both ways round: leaves are seen from behind too.
              faces.push({ points, normal, texture, axes: laid, light: null });
              const back = normal.map((value) => -value) as unknown as Vec3;
              faces.push({ points: points.toReversed(), normal: back, texture, axes: laid, light: null });
            }
          }
    }
  }
  return { faces, textures };
}
