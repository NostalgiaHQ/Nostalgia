// Builds a game's client into .cache/<game>-client and says what to pin (packages/content/src/client.ts). A build that is
// the pinned one also goes where the pages' builds look for it, so they work before its release is published.
//   npm run client -w @nostalgia/goldsrc-client -- halflife | dayofdefeat
// Needs Emscripten (EMSCRIPTEN in build.ts) in .cache/emsdk or where EMSDK points: see docs/DEVELOPMENT.md.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  DOD_CLIENT,
  dodFolder,
  HALFLIFE_CLIENT,
  halfLifeFolder,
  type PinnedFile,
  pinMismatch,
} from "@nostalgia/content/node";
import { buildClient, type Recipe } from "./build";
import { DAY_OF_DEFEAT } from "./dayofdefeat";
import { HALF_LIFE } from "./halflife";

const repo = join(import.meta.dirname, "..", "..", "..");
const GAMES: Readonly<Record<string, { recipe: Recipe; pin: PinnedFile; folder: (cache: string) => string }>> = {
  halflife: { recipe: HALF_LIFE, pin: HALFLIFE_CLIENT, folder: halfLifeFolder },
  dayofdefeat: { recipe: DAY_OF_DEFEAT, pin: DOD_CLIENT, folder: dodFolder },
};

const game = GAMES[process.argv[2] ?? ""];
if (!game) throw new Error(`Which client? ${Object.keys(GAMES).join(" or ")}`);

const output = await buildClient(repo, game.recipe);
const built = readFileSync(output);
console.log(`${output}\nsize: ${built.length},\nsha256: "${createHash("sha256").update(built).digest("hex")}",`);

const changed = pinMismatch(game.pin, built);
if (changed) console.log(`Not the pinned client. ${changed}`);
else {
  const kept = join(game.folder(join(repo, ".cache", "vendor")), game.pin.path);
  mkdirSync(dirname(kept), { recursive: true });
  copyFileSync(output, kept);
  console.log("The pinned client.");
}
