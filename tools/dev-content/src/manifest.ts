// The dev content server's content (packages/content ContentHost): the local game folder, the engine and client
// builds, Nostalgia's skies, and the dev game server's own files. Nostalgia Server's play page serves the same from its Docker image.
import { buildFiles, buildSkies, createContentHost, pluginPrecache, skySources } from "@nostalgia/content/node";
import sharp from "sharp";
import { catalog } from "../../../apps/server/src/games/cs16/catalog.ts";
import { BASE_LIST, ENGINE_DIR, GAME_DIR, ROOT, SERVER_DIR, SKIES_DIR, VENDOR_DIR } from "./paths.js";

/** The files of a plugin being tried out, before it is in the catalog: DEV_PRECACHE, comma separated. */
const TRIAL_PRECACHE = (process.env.DEV_PRECACHE ?? "").split(",").filter(Boolean);

await buildSkies(skySources(ROOT), SKIES_DIR, sharp);

export const content = createContentHost({
  game: GAME_DIR,
  server: SERVER_DIR,
  pack: SKIES_DIR,
  ...buildFiles({ engine: ENGINE_DIR, client: VENDOR_DIR, halflife: "", dod: "" }),
  base: BASE_LIST,
  precache: () => [...pluginPrecache(SERVER_DIR, catalog), ...TRIAL_PRECACHE],
});
