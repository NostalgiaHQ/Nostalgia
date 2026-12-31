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
import { build, type BuildOptions, type Plugin } from "esbuild";
import * as sass from "sass";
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

const app = resolve(import.meta.dirname, "..");
const repo = resolve(app, "../..");
const dist = join(app, "dist");
const ui = join(dist, "ui");

/** SCSS through Dart Sass, as Next.js compiles the web app's: CSS Modules (*.module.scss) as esbuild's local CSS. */
const scss: Plugin = {
  name: "scss",
  setup(context) {
    context.onLoad({ filter: /\.scss$/ }, ({ path }) => ({
      contents: sass.compile(path, { loadPaths: [join(repo, "node_modules")], style: "compressed" }).css,
      loader: path.endsWith(".module.scss") ? "local-css" : "css",
      resolveDir: dirname(path),
    }));
  },
};

/** next/link without Next.js: a plain link, as the play page has it (apps/play/src/page/link.tsx). */
const plainLinks: Plugin = {
  name: "plain-links",
  setup(context) {
    context.onResolve({ filter: /^next\/link$/ }, () => ({
      path: join(repo, "apps", "play", "src", "page", "link.tsx"),
    }));
  },
};

const common: BuildOptions = { bundle: true, sourcemap: true, logLevel: "warning" };
// Electron 45 runs Node 22 and Chromium 140.
const node: BuildOptions = {
  ...common,
  platform: "node",
  target: "node22",
  external: ["electron"],
  legalComments: "none",
};

/** A page's script, with its CSS beside it. */
const page = (entry: string, outfile: string): BuildOptions => ({
  ...common,
  entryPoints: [join(app, "src", "renderer", entry)],
  outfile,
  format: "esm",
  platform: "browser",
  loader: { ".svg": "file", ".webp": "file", ".woff2": "file" },
  target: "chrome140",
  minify: true,
  legalComments: "linked",
  // React's automatic runtime, as tsconfig.json says, for the files a plugin swaps in too (link.tsx).
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [scss, plainLinks],
});

rmSync(dist, { recursive: true, force: true });
mkdirSync(ui, { recursive: true });
const pages = [
  ["launcher/main.tsx", "launcher.js", "index.html"],
  ["game/main.tsx", "game.js", "game.html"],
  ["quake3/main.tsx", "quake3.js", "quake3.html"],
  ["et/main.tsx", "et.js", "et.html"],
  ["openarena/main.tsx", "openarena.js", "openarena.html"],
] as const;
await Promise.all([
  build({
    ...node,
    entryPoints: [join(app, "src", "main", "main.ts")],
    outfile: join(dist, "main.mjs"),
    format: "esm",
    // A bundled CommonJS module that requires one of Node's own finds `require` here.
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  }),
  build({
    ...node,
    entryPoints: [join(app, "src", "preload", "preload.ts")],
    outfile: join(dist, "preload.cjs"),
    format: "cjs",
  }),
  ...pages.map(([entry, script]) => build(page(entry, join(ui, script)))),
]);
for (const [, , html] of pages) copyFileSync(join(app, "src", "renderer", html), join(ui, html));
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
