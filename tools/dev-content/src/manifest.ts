// The dev content server's content (packages/content ContentHost): the local game folder, the engine and client
// builds, Nostalgia's skies, and the dev game server's own files. Nostalgia Server's play page serves the same from its Docker image.
import { buildFiles, buildSkies, createContentHost, pluginPrecache, skySources } from "@nostalgia/content/node";
import sharp from "sharp";
import { catalog } from "../../../apps/server/src/games/cs16/amxx.ts";
import { BASE_LIST, ENGINE_DIR, GAME_DIR, ROOT, SERVER_DIR, SKIES_DIR, VENDOR_DIR } from "./paths.js";

await buildSkies(skySources(ROOT), SKIES_DIR, sharp);

export const content = createContentHost({
  game: GAME_DIR,
  server: SERVER_DIR,
  pack: SKIES_DIR,
  ...buildFiles({ engine: ENGINE_DIR, client: VENDOR_DIR, halflife: "", dod: "" }),
  base: BASE_LIST,
  precache: () => pluginPrecache(SERVER_DIR, catalog),
});
