// Builds the web play pages into the folder given, which the site serves as /play/ (apps/site's build puts it in its
// dist/play). Counter-Strike's is the folder's own page:
//   index.html     the page, with its content security policy
//   play.js/.css   the page's script (src/page/main.tsx) and styles, with the bundled packages' licences in *.LEGAL.txt
//   build/         for each game (cstrike/, valve/) the engine's modules and the packs that ship with them, laid out as the content protocol's engine/
//                  and files/: the page's script runs that engine, so they come from this build (apps/web content/plan
//                  Builds). The map pictures are the site's own /maps/.
// and the games whose pages connect by themselves have theirs, with nothing of the others': quake3/ (src/quake3), et/
// (src/et) and openarena/ (src/openarena), each with
//   index.html, play.js/.css, the browser build of its engine with its licence, and the pictures of its modes (art/), with
//                  those of OpenArena's characters
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build, type BuildOptions } from "esbuild";
import { type Page, plainLinks, scss } from "../../play/scripts/page";
import { copyEtPage, ET_PAGE } from "../../play/scripts/et";
import { copyOpenArenaPage, OPENARENA_PAGE } from "../../play/scripts/openarena";
import { copyQuake3Page, QUAKE3_PAGE } from "../../play/scripts/quake3";
import { app, publishBuildFiles, repo } from "./builds";
import { pageHtml } from "./pageHtml";

const out = process.argv[2];
if (!out) throw Error("Name the folder to build the page into: npm run page -- <folder>");
const target = resolve(out);
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

const quake3 = join(target, QUAKE3_PAGE);
const et = join(target, ET_PAGE);
const openarena = join(target, OPENARENA_PAGE);
for (const folder of [quake3, et, openarena]) mkdirSync(folder);

const bundle = (page: Page, folder: string, define: Record<string, string> = {}): BuildOptions => ({
  entryPoints: [join(app, "src", page, "main.tsx")],
  outfile: join(folder, "play.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  loader: { ".svg": "file", ".webp": "file", ".woff2": "file" },
  // The costumes' fonts and pictures, at the site's own addresses.
  external: ["/fonts/*", "/maps/*", "/play/*"],
  target: ["chrome120", "firefox120", "safari17"],
  minify: true,
  // No source map: it would outweigh the page, and the source is on GitHub.
  sourcemap: false,
  legalComments: "linked",
  // React's automatic runtime, as tsconfig.json says, for the files a plugin swaps in too (link.tsx).
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"', ...define },
  plugins: [scss, plainLinks],
  logLevel: "warning",
});
const html = (folder: "page" | "direct") => pageHtml(readFileSync(join(app, "src", folder, "index.html"), "utf8"));

const builds = await publishBuildFiles(join(target, "build"));
await Promise.all([
  build(bundle("page", target, { NOSTALGIA_BUILDS: JSON.stringify(builds) })),
  build(bundle("quake3", quake3)),
  copyQuake3Page(repo, quake3, html("direct")),
  build(bundle("et", et)),
  copyEtPage(repo, et, html("direct")),
  build(bundle("openarena", openarena)),
  copyOpenArenaPage(repo, openarena, html("direct")),
]);
writeFileSync(join(target, "index.html"), html("page"));
console.log(`play pages built in ${target}`);
