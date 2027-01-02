// Builds the game client into dist/, what electron-builder packs:
//   main.mjs        the main process (src/main), ES modules: the map pack's fetcher it shares with Nostalgia Server
//                   (apps/server/scripts/fetch-maps.ts) awaits at its top level, which CommonJS can't hold
//   preload.cjs     the preload (src/preload), CommonJS, as sandboxed preloads require
//   ui/             the pages: index.html (the launcher), game.html (the page of the games Xash3D runs), quake3.html
//                   (Quake III Arena's), et.html (Enemy Territory's) and openarena.html (OpenArena's), their scripts and
//                   styles, with the bundled packages' licences in *.LEGAL.txt; maps/, the map pictures
//                   (apps/site/public/maps); art/, the modes' (apps/server/src/assets/art), with small square ones in
//                   art/small, and OpenArena's characters with whose they are; and the engines those three pages
//                   start (ioquake3, which two share, and etjs), with their licences
//   engine/         the engine's files from xash3d-fwgs (npm)
//   client/         the Counter-Strike client build, downloaded from jsDelivr and checked against its pins; halflife/ and
//                   dod/, those of Half-Life and Day of Defeat, from this repository's releases
//   skies/          Nostalgia's skies for Counter-Strike's maps (packages/content/skies), as the files the engine reads
//   base-files.txt  game files any match opens (packages/content)
import { copyFileSync, cpSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";
import {
  ALL_BUILD_FILES,
  BUILD_LICENSES,
  buildSkies,
  fetchClients,
  GAME_CONTENT,
  SKIES,
  skySources,
} from "@nostalgia/content/node";
import { copyMapPictures } from "../../play/scripts/pictures";
import { copyEtEngine } from "../../play/scripts/et";
import { characterArt } from "../../play/scripts/openarena";
import { copyQuake3Engine } from "../../play/scripts/quake3";
import { ART_NAMES, THUMB_SIZE } from "../../site/src/lib/games";
import { ART, PICTURES } from "../src/renderer/pictures";
import { bundles, PAGES } from "./bundles";

const app = resolve(import.meta.dirname, "..");
const repo = resolve(app, "../..");
const dist = join(app, "dist");
const ui = join(dist, "ui");

rmSync(dist, { recursive: true, force: true });
mkdirSync(ui, { recursive: true });
await Promise.all(bundles(dist, ui).map((options) => build(options)));
for (const [, , html] of PAGES) copyFileSync(join(app, "src", "renderer", html), join(ui, html));
copyMapPictures(join(repo, "apps", "site", "public", "maps"), join(ui, PICTURES));
const art = join(repo, "apps", "server", "src", "assets", "art");
cpSync(art, join(ui, ART), { recursive: true });
cpSync(characterArt(repo), join(ui, ART), { recursive: true });
// Cut as the site's are (apps/site/src/pages/art).
mkdirSync(join(ui, ART, "small"));
await Promise.all(
  ART_NAMES.map((name) =>
    sharp(join(art, `${name}.webp`))
      .resize(THUMB_SIZE, THUMB_SIZE, { fit: "cover", position: "attention" })
      .webp({ quality: 72 })
      .toFile(join(ui, ART, "small", `${name}.webp`)),
  ),
);
await Promise.all([copyQuake3Engine(repo, ui), copyEtEngine(repo, ui)]);
await buildSkies(skySources(repo), join(dist, SKIES), sharp);
const data = join(repo, "packages", "content", "data");
for (const { baseList } of Object.values(GAME_CONTENT)) copyFileSync(join(data, baseList), join(dist, baseList));

// The engine's and the games' client files, in the folders the main process reads them from (src/main/host.ts).
const from = {
  engine: dirname(createRequire(join(repo, "apps", "play", "package.json")).resolve("xash3d-fwgs/xash.wasm")),
  ...(await fetchClients(join(repo, ".cache", "vendor"))),
};
for (const file of ALL_BUILD_FILES) {
  const target = join(dist, file.from, file.path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(from[file.from], file.path), target);
}
for (const [build, license] of Object.entries(BUILD_LICENSES))
  copyFileSync(join(data, license), join(dist, build, "LICENSE"));
console.log(`game client built in ${dist}`);
