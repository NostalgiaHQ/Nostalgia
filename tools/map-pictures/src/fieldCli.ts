// Draws Day of Defeat's field maps (or only the maps named) from a local game folder into the folder the site serves the
// map pictures from, and writes where each lies into @nostalgia/protocol/fieldMaps's manifest, keeping the maps it didn't
// draw. It only reads the game folder: no game file is copied anywhere.
//   npm run map-field -- <game folder> [--out <folder>] [--map <name>]...
// The game folder is the one with dod/ in it, from a licensed copy of the game.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { FIELD_PLACEMENTS, fieldFile } from "@nostalgia/protocol/fieldMaps";
import { readCollision } from "./adverts/collision";
import { reachable, starts } from "./adverts/reach";
import { drawFieldMap } from "./field/draw";
import { walkedGround } from "./field/ground";
import { fieldManifestSource } from "./field/manifest";
import { encodeJpeg } from "./jpeg";
import { readLevel } from "./level";

const QUALITY = 78;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: "string" }, map: { type: "string", multiple: true } },
});
if (!positionals[0]) {
  console.error("Usage: npm run map-field -- <game folder> [--out <folder>] [--map <name>]...");
  process.exit(2);
}
// npm runs the script in the tool's folder; paths on the command line are from where npm was run.
const here = process.env.INIT_CWD ?? process.cwd();
const folder = join(resolve(here, positionals[0]), "dod", "maps");
const out = values.out ? resolve(here, values.out) : resolve(import.meta.dirname, "../../../apps/site/public/maps");
const manifest = resolve(import.meta.dirname, "../../../packages/protocol/src/fieldPlacements.ts");
const maps =
  values.map ??
  readdirSync(folder)
    .filter((file) => file.toLowerCase().endsWith(".bsp"))
    .map((file) => file.slice(0, -4).toLowerCase());

const placements = { ...FIELD_PLACEMENTS };
for (const map of maps) {
  const from = performance.now();
  const bsp = readFileSync(join(folder, `${map}.bsp`));
  const level = readLevel(bsp);
  const collision = readCollision(bsp);
  const ground = walkedGround(collision, reachable(collision, starts(level.entities)));
  const { frame, rgb } = drawFieldMap(level, ground);
  const picture = encodeJpeg(rgb, frame.width, frame.height, QUALITY);
  writeFileSync(join(out, fieldFile(map)), picture);
  const { x, y, zoom, rotated } = frame;
  placements[map] = { x, y, zoom, rotated };
  console.log(
    `${map}: ${frame.width} × ${frame.height}, ${ground.length} places, ${Math.round(picture.length / 1024)} KB, ` +
      `${Math.round((performance.now() - from) / 100) / 10} s`,
  );
}
// A trial into another folder leaves the pages' manifest alone.
if (!values.out) writeFileSync(manifest, fieldManifestSource(placements));
