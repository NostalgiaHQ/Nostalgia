// The games' sites, built together to static files: a folder each (/cstrike/, /quake/, /halflife/, /dayofdefeat/, /enemyterritory/,
// /openarena/), which the Worker (src/worker.ts) serves as the front page of that game's domain.
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";

export default defineConfig({
  build: { format: "directory" },
  // Astro's compression drops the line break between text and a tag on the next line, which runs words together.
  compressHTML: false,
  vite: {
    css: {
      preprocessorOptions: {
        scss: { loadPaths: [fileURLToPath(new URL("../../node_modules", import.meta.url))] },
      },
    },
  },
});
