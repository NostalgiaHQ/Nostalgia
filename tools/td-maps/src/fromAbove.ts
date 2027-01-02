// A map straight from above, cut to its plan: what the build screen shows under its squares. Made from a map compiled with
// its roofs; what hangs over the way is left out, so that every square shows.
//   npx tsx src/fromAbove.ts <map.bsp> --game <game folder> --out <picture.jpg> [--square <pixels>]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { CELL, corner, isFloor } from "@nostalgia/protocol/towerDefence";
import { angledCamera } from "../../map-pictures/src/camera.ts";
import { encodeJpeg } from "../../map-pictures/src/jpeg.ts";
import { readLevel } from "../../map-pictures/src/level.ts";
import { rasterize } from "../../map-pictures/src/raster.ts";
import { resample } from "../../map-pictures/src/resample.ts";
import { loadTextures } from "../../map-pictures/src/textures.ts";
import { LOOKS } from "./build.ts";
import { readDrawing } from "./drawing.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { game: { type: "string" }, out: { type: "string" }, square: { type: "string", default: "32" } },
});
const [file] = positionals;
const { game, out } = values;
if (!file || !game || !out) throw new Error("Which map, game folder and picture?");
const name = basename(file, ".bsp");
const { plan } = readDrawing(name);
const bsp = readFileSync(file);
const level = readLevel(bsp);
const [west, north] = corner(plan);
const faces = level.faces.filter(({ points }) => {
  const middle = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis]!, 0) / points.length);
  const cell = [Math.floor((middle[0]! - west) / CELL), Math.floor((north - middle[1]!) / CELL)] as const;
  return !isFloor(plan, cell) || points.some((point) => point[2] < 60);
});
const wads = (LOOKS[name]?.wads ?? []).map((wad) =>
  readFileSync(["cstrike", "valve"].map((each) => join(game, each, wad)).find((path) => existsSync(path)) ?? wad),
);
const { textures } = loadTextures(bsp, new Set(faces.map((face) => face.texture)), wads);
const [width, height] = [plan.cols * Number(values.square), plan.rows * Number(values.square)];
const window = [west, -north, -west, north] as const;
const frame = rasterize({ ...level, faces }, textures, angledCamera(90, 90), width * 2, window);
writeFileSync(out, encodeJpeg(resample(frame, width, height, "contain", [20, 22, 26]), width, height, 82));
console.log(out);
