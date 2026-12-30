// The site: the product page, the server list and the guides, built to static files. The registry Worker
// (apps/registry) serves them beside its API, so the site and /api/servers share one origin.
import { fileURLToPath } from "node:url";
import { WEBSITE } from "@nostalgia/protocol/website";
import { defineConfig } from "astro/config";
import { inlineScripts } from "./src/build/inline-scripts";

export default defineConfig({
  site: WEBSITE,
  build: { format: "directory" },
  // Astro's compression drops the line break between text and a tag on the next line ("choose<b>Open</b>"), which
  // runs words together. The pages are small; keep their whitespace.
  compressHTML: false,
  vite: {
    // Run inline, before the first paint: the festive mark (src/scripts/festive.ts).
    plugins: [inlineScripts({ festive: fileURLToPath(new URL("./src/scripts/festive.ts", import.meta.url)) })],
    css: {
      preprocessorOptions: {
        scss: { loadPaths: [fileURLToPath(new URL("../../node_modules", import.meta.url))] },
      },
    },
    // In development the list comes from the Worker in workerd: npm run dev -w @nostalgia/registry.
    server: { proxy: { "/api": "http://127.0.0.1:8787" } },
  },
});
