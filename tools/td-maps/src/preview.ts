// Draws a compiled map from above and from players' eyes, on the CPU, to judge it without starting the game.
//   npx tsx src/preview.ts <map.bsp> --game <game folder> --out <folder> [--skies <folder>] [--eye "x y z yaw pitch"]...
// --skies is a folder with our own skies as the engine reads them (packages/content buildSkies writes one).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { decodeTga } from "../../../apps/web/lib/game/match/tga.ts";
import { look } from "../../map-pictures/src/adverts/eyeView.ts";
import { angledCamera } from "../../map-pictures/src/camera.ts";
import { encodeJpeg } from "../../map-pictures/src/jpeg.ts";
import { readLevel } from "../../map-pictures/src/level.ts";
import { type Frame, rasterize } from "../../map-pictures/src/raster.ts";
import { LOOKS } from "./build.ts";
import { modelFaces } from "./models.ts";
import { resample } from "../../map-pictures/src/resample.ts";
import { loadTextures } from "../../map-pictures/src/textures.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    game: { type: "string" },
    out: { type: "string" },
    skies: { type: "string" },
    width: { type: "string", default: "1920" },
    eye: { type: "string", multiple: true, default: [] },
  },
});
const file = positionals[0];
if (!file || !values.game || !values.out) throw new Error("Which map, game folder and output folder?");
const bsp = readFileSync(file);
const level = readLevel(bsp);
const game = values.game;
const wads = (LOOKS[basename(file, ".bsp")]?.wads ?? []).map((wad) =>
  readFileSync(["cstrike", "valve"].map((each) => join(game, each, wad)).find((path) => existsSync(path)) ?? wad),
);
const { textures, missing } = loadTextures(bsp, new Set(level.faces.map((face) => face.texture)), wads);
const models = modelFaces(level.entities, game);
for (const [name, texture] of models.textures) textures.set(name, texture);
level.faces.push(...models.faces);
if (missing.length) console.warn(`missing textures: ${missing.join(", ")}`);
mkdirSync(values.out, { recursive: true });

const WIDTH = Number(values.width);
const SIDES = ["rt", "lf", "ft", "bk", "up", "dn"] as const;
const skyname = level.entities[0]?.skyname ?? "des";
const box = SIDES.map((side) => {
  const folder = join(game, "cstrike/gfx/env");
  const wanted = `${skyname}${side}.tga`.toLowerCase();
  const name = [...(values.skies ? [join(values.skies, "gfx/env")] : []), folder, join(game, "valve/gfx/env")]
    .flatMap((each) => readdirSync(each).map((file) => join(each, file)))
    .find((path) => basename(path).toLowerCase() === wanted);
  return name ? decodeTga(readFileSync(name)) : undefined;
});

/** The sky behind everything, as the game wraps it: each side a square seen from the middle of a cube. */
function sky({ width, height, color, covered }: Frame, yaw: number, pitch: number): void {
  const { forward, right, up } = angledCamera(yaw, -pitch);
  for (let i = 0; i < width * height; i++) {
    if (covered[i]) continue;
    const [a, b] = [
      ((i % width) + 0.5 - width / 2) / (width / 2),
      (height / 2 - Math.floor(i / width) - 0.5) / (width / 2),
    ];
    const [x, y, z] = [0, 1, 2].map((k) => forward[k]! + right[k]! * a + up[k]! * b) as [number, number, number];
    const most = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    // Each side's picture runs along these from left to right and from top to bottom.
    const [side, s, t] =
      most === Math.abs(z)
        ? z > 0
          ? [4, -y / most, x / most]
          : [5, -y / most, -x / most]
        : most === Math.abs(x)
          ? x > 0
            ? [0, -y / most, -z / most]
            : [1, y / most, -z / most]
          : y > 0
            ? [3, x / most, -z / most]
            : [2, -x / most, -z / most];
    const image = box[side];
    if (!image) continue;
    const pixel = (value: number, size: number) => Math.min(size - 1, Math.floor(((value + 1) / 2) * size));
    const at = (pixel(t, image.height) * image.width + pixel(s, image.width)) * 4;
    for (let k = 0; k < 3; k++) color[i * 3 + k] = image.data[at + k]! / 255;
    covered[i] = 1;
  }
}

function save(name: string, frame: Frame, width: number): void {
  const height = Math.round((width * frame.height) / frame.width);
  const path = join(values.out ?? ".", `${basename(file ?? "", ".bsp")}-${name}.jpg`);
  writeFileSync(path, encodeJpeg(resample(frame, width, height, "contain", [126, 168, 208]), width, height, 85));
  console.log(path);
}

save("above", rasterize(level, textures, angledCamera(90, 55), 1800), 1400);
values.eye.forEach((eye, i) => {
  const [x = 0, y = 0, z = 0, yaw = 0, pitch = 0] = eye.split(" ").map(Number);
  const picture = look(level, textures, { at: [x, y, z], yaw, pitch }, WIDTH, (WIDTH * 9) / 16);
  sky(picture, yaw, pitch);
  save(`eye${i + 1}`, picture, WIDTH / 2);
});
console.log(`${level.faces.length} faces`);
