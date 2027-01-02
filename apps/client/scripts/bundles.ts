// The game client's scripts, as esbuild bundles them: the main process, the preload and the window's pages.
import { dirname, join, resolve } from "node:path";
import type { BuildOptions, Plugin } from "esbuild";
import * as sass from "sass";

const app = resolve(import.meta.dirname, "..");
const repo = resolve(app, "../..");

/** The window's pages: each one's script in src/renderer, and the script and the page it becomes. */
export const PAGES = [
  ["launcher/main.tsx", "launcher.js", "index.html"],
  ["game/main.tsx", "game.js", "game.html"],
  ["quake3/main.tsx", "quake3.js", "quake3.html"],
  ["et/main.tsx", "et.js", "et.html"],
  ["openarena/main.tsx", "openarena.js", "openarena.html"],
] as const;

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

/** All of them, written to `dist`, the pages to its folder `ui`. */
export const bundles = (dist: string, ui: string): BuildOptions[] => [
  {
    ...node,
    entryPoints: [join(app, "src", "main", "main.ts")],
    outfile: join(dist, "main.mjs"),
    format: "esm",
    // A bundled CommonJS module that requires one of Node's own finds `require` here.
    banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  },
  {
    ...node,
    entryPoints: [join(app, "src", "preload", "preload.ts")],
    outfile: join(dist, "preload.cjs"),
    format: "cjs",
  },
  ...PAGES.map(([entry, script]) => page(entry, join(ui, script))),
];
