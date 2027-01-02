// Builds the play folder Nostalgia Server's Docker image serves at /play/ (apps/server/src/web/play.ts), into dist/ or the
// folder given:
//   host.cjs        the server side (src/server/host.ts), which Nostalgia Server loads
//   page/           the page: index.html, play.js and play.css, with the bundled packages' licences in *.LEGAL.txt,
//                   and maps/, the map pictures for its loading screen (apps/site/public/maps)
//   engine/         the engine's files from xash3d-fwgs (npm)
//   client/         the Counter-Strike client build, downloaded from jsDelivr and checked against its pins
//   dod/            Day of Defeat's client build, likewise
//   halflife/       Half-Life's client build, likewise, with Valve's SDK licence
//   base-files.txt, base-files-valve.txt
//                   game files any match of each game opens (packages/content)
//   quake3/, et/, openarena/
//                   Quake III Arena's page, Enemy Territory's and OpenArena's (quake3.ts, et.ts, openarena.ts), which each
//                   game's server side in Nostalgia Server serves by itself
// Each page's scripts, styles and engine have a compressed copy beside them (.gz), which is what browsers get.
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { build } from "esbuild";
import { ALL_BUILD_FILES, BUILD_LICENSES, type BuildFile, fetchClients, GAME_CONTENT } from "@nostalgia/content/node";
import { writeGzipCopies } from "../../server/src/web/gzip-copies.ts";
import { PICTURES } from "../src/page/pictures";
import { LAYOUT } from "../src/server/host";
import { copyEtPage, ET_PAGE } from "./et";
import { copyOpenArenaPage, OPENARENA_PAGE } from "./openarena";
import { type Page, pageBundle } from "./page";
import { copyMapPictures } from "./pictures";
import { copyQuake3Page, QUAKE3_PAGE } from "./quake3";

const app = resolve(import.meta.dirname, "..");
const repo = resolve(app, "../..");
const out = resolve(process.argv[2] ?? join(app, "dist"));

rmSync(out, { recursive: true, force: true });
const page = join(out, LAYOUT.page);
mkdirSync(page, { recursive: true });

/** The page of a game with one of its own, in a folder of its name, and what its bundle doesn't make. */
async function ownPage(name: Page, copyRest: (repo: string, out: string) => Promise<void>): Promise<void> {
  const folder = join(out, name);
  mkdirSync(folder, { recursive: true });
  await Promise.all([build(pageBundle(join(folder, "play.js"), name)), copyRest(repo, folder)]);
}

await Promise.all([
  build(pageBundle(join(page, "play.js"))),
  ownPage(QUAKE3_PAGE, copyQuake3Page),
  ownPage(ET_PAGE, copyEtPage),
  build({
    entryPoints: [join(app, "src", "server", "host.ts")],
    outfile: join(out, "host.cjs"),
    bundle: true,
    format: "cjs",
    platform: "node",
    target: "node24",
    sourcemap: true,
    legalComments: "linked",
    logLevel: "warning",
  }),
]);
// After Quake's, whose engine it takes: that is there by now.
await ownPage(OPENARENA_PAGE, copyOpenArenaPage);
copyFileSync(join(app, "src", "page", "index.html"), join(page, "index.html"));
copyMapPictures(join(repo, "apps", "site", "public", "maps"), join(page, PICTURES));
for (const folder of [page, QUAKE3_PAGE, ET_PAGE, OPENARENA_PAGE]) writeGzipCopies(resolve(out, folder));
const data = join(repo, "packages", "content", "data");
for (const { baseList } of Object.values(GAME_CONTENT)) copyFileSync(join(data, baseList), join(out, baseList));

// The engine's and the clients' files, in the folders the host reads them from (packages/content buildFiles).
const from = {
  engine: dirname(createRequire(join(app, "package.json")).resolve("xash3d-fwgs/xash.wasm")),
  ...(await fetchClients(join(repo, ".cache", "vendor"))),
};
for (const file of ALL_BUILD_FILES) {
  const target = join(out, LAYOUT[file.from], file.path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(from[file.from], file.path), target);
}
for (const [build, license] of Object.entries(BUILD_LICENSES))
  copyFileSync(join(data, license), join(out, LAYOUT[build as BuildFile["from"]], "LICENSE"));
console.log(`play page built in ${out}`);
