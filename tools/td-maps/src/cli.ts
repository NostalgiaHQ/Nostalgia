// Makes a Tower Defence map from its plan: writes the .map and, with the compile tools, the .bsp.
//   npm run td-maps -- <plan> --tools <SDHLT folder> --game <game folder> [--out <folder>] [--draft] [--roofs]
// The tools are SDHLT's four programs (github.com/seedee/SDHLT), built for this system. The game folder is a licensed
// copy's, with valve/ in it: its textures are read to compile, and stay out of the map.
import { readDrawing } from "./drawing.ts";
import { BUDGET, heaviest, MOST_SENT, mostSent, places, views } from "./drawn.ts";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { wallLight } from "../../map-pictures/src/adverts/light.ts";
import { readLevel } from "../../map-pictures/src/level.ts";
import { embeddedTextures } from "../../map-pictures/src/textures.ts";
import { LOOKS, makeMap, TOOL_WAD } from "./build.ts";
import { type Entity, writeMap } from "./mapFile.ts";
import { OWN_WAD, ownPictures, ownWad } from "./ownTextures.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tools: { type: "string" },
    game: { type: "string" },
    out: { type: "string", default: "." },
    // For pictures from above: the game leaves roofs out.
    roofs: { type: "boolean", default: false },
    /** A JSON file of more entities, such as turrets and creatures for a picture of a match. */
    more: { type: "string" },
    draft: { type: "boolean", default: false },
  },
});
const name = positionals[0];
if (!name || !values.tools || !values.game) {
  console.error(
    "Usage: npm run td-maps -- <plan> --tools <folder> --game <folder> [--out <folder>] [--draft] [--roofs]",
  );
  process.exit(2);
}
const OWN = new Set(ownPictures().map((picture) => picture.name.toLowerCase()));
const here = process.env.INIT_CWD ?? process.cwd();
const tools = resolve(here, values.tools);
const game = resolve(here, values.game);
const out = resolve(here, values.out);

const more = values.more ? (JSON.parse(readFileSync(resolve(here, values.more), "utf8")) as Entity[]) : [];
const wads = LOOKS[name]?.wads ?? [];
const map = makeMap(name, undefined, values.roofs);
mkdirSync(out, { recursive: true });
// The tools write the WADs' paths into the map, so they run where a bare name finds each.
const work = mkdtempSync(join(tmpdir(), "td-maps-"));
try {
  for (const wad of wads) {
    const folder = ["cstrike", "valve"].find((each) => existsSync(join(game, each, wad)));
    if (!folder) throw new Error(`no ${wad} in ${game}`);
    symlinkSync(join(game, folder, wad), join(work, wad));
  }
  writeFileSync(join(work, OWN_WAD), ownWad());
  symlinkSync(join(tools, TOOL_WAD), join(work, TOOL_WAD));
  writeFileSync(join(work, `${name}.map`), writeMap([...map.entities, ...more]));
  const run = (tool: string, ...args: string[]) => {
    const log = execFileSync(join(tools, tool), [...args, name], { cwd: work, encoding: "utf8", maxBuffer: 1 << 26 });
    for (const line of log.split("\n")) if (/warning|error|leak|seconds elapsed/i.test(line)) console.log(line.trim());
  };
  // Our own textures go into the map. The game's are only named.
  run("sdHLCSG", "-low", "-wadinclude", OWN_WAD);
  run("sdHLBSP", "-low");
  run("sdHLVIS", "-low", "-threads", "4", "-full");
  run("sdHLRAD", "-low", "-threads", "4", ...(values.draft ? ["-fast", "-bounce", "1"] : ["-extra", "-bounce", "4"]));
  const carried = [...embeddedTextures(readFileSync(join(work, `${name}.bsp`))).keys()].filter(
    (texture) => !OWN.has(texture),
  );
  if (carried.length) throw new Error(`the map would carry the game's own textures: ${carried.join(", ")}`);
  copyFileSync(join(work, `${name}.bsp`), join(out, `${name}.bsp`));
  copyFileSync(join(work, `${name}.map`), join(out, `${name}.map`));
  // The lines for apps/server/native/adverts/spots.ini, each as bright as the map lights its wall.
  const level = readLevel(readFileSync(join(work, `${name}.bsp`)));
  const signs = map.signs.map(({ at, yaw, width, height }) => {
    const light = wallLight(level, { centre: at, yaw, width, height });
    return `${at.map(Math.round).join(" ")} 0 ${yaw} 0 ${width} ${height} ${light ?? 255}`;
  });
  writeFileSync(join(out, `${name}.signs.ini`), [`[${name}]`, ...signs, ""].join("\n"));
  const all = views(readFileSync(join(work, `${name}.bsp`)), places(readDrawing(name).plan));
  console.log(heaviest(all));
  if (mostSent(all) > MOST_SENT) console.warn(`more than ${MOST_SENT} things in sight of one place: join some`);
  if ((all[0]?.faces ?? 0) > BUDGET) throw new Error(`over the budget of ${BUDGET} faces in one view`);
  console.log(`${name}: ${join(out, `${name}.bsp`)}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
