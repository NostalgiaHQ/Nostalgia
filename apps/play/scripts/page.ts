// The play pages' scripts, as esbuild bundles them: the web app's game screens without Next.js. The games Xash3D runs
// share one (src/page). Quake III Arena (src/quake3), Enemy Territory (src/et) and OpenArena (src/openarena) each have
// their own, with nothing of the others' pages.
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { BuildOptions, Plugin } from "esbuild";
import * as sass from "sass";

const app = resolve(import.meta.dirname, "..");
const repo = resolve(app, "../..");

/**
 * SCSS through Dart Sass, as Next.js compiles the web app's: CSS Modules (*.module.scss) as esbuild's local CSS. The fonts
 * a stylesheet names go beside it.
 */
export const scss: Plugin = {
  name: "scss",
  setup(context) {
    context.onLoad({ filter: /\.scss$/ }, ({ path }) => ({
      contents: sass.compile(path, { loadPaths: [join(repo, "node_modules")], style: "compressed" }).css,
      loader: path.endsWith(".module.scss") ? "local-css" : "css",
      resolveDir: dirname(path),
    }));
    context.onLoad({ filter: /\.woff2$/ }, async ({ path }) => ({ contents: await readFile(path), loader: "file" }));
  },
};

/** next/link without Next.js: a plain link (src/page/link.tsx). */
export const plainLinks: Plugin = {
  name: "plain-links",
  setup(context) {
    context.onResolve({ filter: /^next\/link$/ }, () => ({ path: join(app, "src", "page", "link.tsx") }));
  },
};

/** The pages' folders in src. */
export type Page = "page" | "quake3" | "et" | "openarena";

/** esbuild's options for a page's script, written to outfile (play.js) with its CSS beside it. */
export function pageBundle(outfile: string, page: Page = "page"): BuildOptions {
  return {
    entryPoints: [join(app, "src", page, "main.tsx")],
    outfile,
    bundle: true,
    format: "esm",
    platform: "browser",
    loader: { ".svg": "file", ".webp": "file", ".woff2": "file" },
    target: ["chrome120", "firefox120", "safari17"],
    minify: true,
    sourcemap: true,
    legalComments: "linked",
    // React's automatic runtime, as tsconfig.json says. esbuild applies tsconfig.json only to the files it resolves
    // itself, so without this the file a plugin swaps in (link.tsx) calls a global React the page doesn't have.
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [scss, plainLinks],
    logLevel: "warning",
  };
}
