// Draws a compiled map from above and from players' eyes, on the CPU, to judge it without starting the game.
//   npx tsx src/preview.ts <map.bsp> --game <game folder> --out <folder> [--eye "x y z yaw pitch"]...
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { look } from "../../map-pictures/src/adverts/eyeView.ts";
import { angledCamera } from "../../map-pictures/src/camera.ts";
import { encodeJpeg } from "../../map-pictures/src/jpeg.ts";
import { type Level, readLevel } from "../../map-pictures/src/level.ts";
import { type Frame, rasterize } from "../../map-pictures/src/raster.ts";
import { resample } from "../../map-pictures/src/resample.ts";
import { loadTextures } from "../../map-pictures/src/textures.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { game: { type: "string" }, out: { type: "string" }, eye: { type: "string", multiple: true, default: [] } },
});
const file = positionals[0];
if (!file || !values.game || !values.out) throw new Error("Which map, game folder and output folder?");
const bsp = readFileSync(file);
const level = readLevel(bsp);
const wads = [readFileSync(join(values.game, "valve", "halflife.wad"))];
const { textures, missing } = loadTextures(bsp, new Set(level.faces.map((face) => face.texture)), wads);
if (missing.length) console.warn(`missing textures: ${missing.join(", ")}`);
mkdirSync(values.out, { recursive: true });

function save(name: string, frame: Frame, width: number): void {
  const height = Math.round((width * frame.height) / frame.width);
  const path = join(values.out ?? ".", `${basename(file ?? "", ".bsp")}-${name}.jpg`);
  writeFileSync(path, encodeJpeg(resample(frame, width, height, "contain", [16, 18, 22]), width, height, 85));
  console.log(path);
}

/** The map with its roof off, so the floor shows from above. */
const roofless: Level = { ...level, faces: level.faces.filter((face) => face.points.some((point) => point[2] < 200)) };
save("above", rasterize(roofless, textures, angledCamera(90, 62), 1600), 1200);
values.eye.forEach((eye, i) => {
  const [x = 0, y = 0, z = 0, yaw = 0, pitch = 0] = eye.split(" ").map(Number);
  save(`eye${i + 1}`, look(level, textures, { at: [x, y, z], yaw, pitch }, 1280, 720), 960);
});
console.log(`${level.faces.length} faces`);
