// Regenerates data/base-files.txt, or another game's list (../src/games.ts) with its folder's name after the log, from an
// engine file-open log (the engine test page's "Save file log", written to tools/dev-content/out/<map>-online.json after joining a real server and playing a round).
//   npm run base-list -w @nostalgia/content -- tools/dev-content/out/de_dust2-online.json [valve]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type GameMod, gameMods, MODS } from "@nostalgia/protocol";
import { GAME_CONTENT } from "../src/games";
import { baseListFromLog } from "../src/select";

const here = dirname(fileURLToPath(import.meta.url));
const file = process.argv[2];
if (!file) throw new Error("Pass the path of a file-open log.");
const folder = process.argv[3] ?? "cstrike";
const mod: GameMod | undefined = gameMods.find((known) => known === folder);
if (!mod) throw new Error(`${folder} is no game folder: use one of ${gameMods.join(", ")}.`);
const { baseList } = GAME_CONTENT[mod];
const log = JSON.parse(readFileSync(resolve(process.cwd(), file), "utf8")) as { opened: string[] };
const list = baseListFromLog(log.opened, mod);
const header = `# Game files any ${MODS[mod].name} match opens, from an engine file-open log (scripts/base-list.ts).\n`;
writeFileSync(join(here, "../data", baseList), header + list.join("\n") + "\n");
console.log(`${list.length} paths written to data/${baseList}`);
