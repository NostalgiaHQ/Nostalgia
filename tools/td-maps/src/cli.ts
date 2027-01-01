// Makes a Tower Defence map from its plan: writes the .map and, with the compile tools, the .bsp.
//   npm run td-maps -- <plan> --tools <SDHLT folder> --game <game folder> [--out <folder>] [--draft]
// The tools are SDHLT's four programs (github.com/seedee/SDHLT), built for this system. The game folder is a licensed
// copy's, with valve/ in it: its textures are read to compile, and stay out of the map.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { embeddedTextures } from "../../map-pictures/src/textures.ts";
import { buildCorridor } from "./corridor.ts";
import { writeMap } from "./mapFile.ts";
import { parsePlan } from "@nostalgia/protocol/towerDefence";

const WADS = ["halflife.wad"];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tools: { type: "string" },
    game: { type: "string" },
    out: { type: "string", default: "." },
    draft: { type: "boolean", default: false },
  },
});
const name = positionals[0];
if (!name || !values.tools || !values.game) {
  console.error("Usage: npm run td-maps -- <plan> --tools <folder> --game <folder> [--out <folder>] [--draft]");
  process.exit(2);
}
const here = process.env.INIT_CWD ?? process.cwd();
const tools = resolve(here, values.tools);
const game = resolve(here, values.game);
const out = resolve(here, values.out);

const plan = parsePlan(name, readFileSync(join(import.meta.dirname, "..", "plans", `${name}.txt`), "utf8"));
mkdirSync(out, { recursive: true });
// The tools write the WADs' paths into the map, so they run where a bare name finds each.
const work = mkdtempSync(join(tmpdir(), "td-maps-"));
try {
  for (const wad of WADS) symlinkSync(join(game, "valve", wad), join(work, wad));
  symlinkSync(join(tools, "sdhlt.wad"), join(work, "sdhlt.wad"));
  writeFileSync(join(work, `${name}.map`), writeMap(buildCorridor(plan, [...WADS, "sdhlt.wad"])));
  const run = (tool: string, ...args: string[]) => {
    const log = execFileSync(join(tools, tool), [...args, name], { cwd: work, encoding: "utf8", maxBuffer: 1 << 26 });
    for (const line of log.split("\n")) if (/warning|error|leak|seconds elapsed/i.test(line)) console.log(line.trim());
  };
  run("sdHLCSG", "-low");
  run("sdHLBSP", "-low");
  run("sdHLVIS", "-low", ...(values.draft ? ["-fast"] : ["-full"]));
  run("sdHLRAD", "-low", ...(values.draft ? ["-fast", "-bounce", "1"] : ["-extra", "-bounce", "4"]));
  const carried = [...embeddedTextures(readFileSync(join(work, `${name}.bsp`))).keys()];
  if (carried.length) throw new Error(`the map would carry the game's own textures: ${carried.join(", ")}`);
  copyFileSync(join(work, `${name}.bsp`), join(out, `${name}.bsp`));
  copyFileSync(join(work, `${name}.map`), join(out, `${name}.map`));
  console.log(`${name}: ${join(out, `${name}.bsp`)}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
