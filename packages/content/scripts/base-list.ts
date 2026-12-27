// Regenerates data/base-files.txt, or with "valve" Half-Life's data/base-files-valve.txt, from an engine file-open log (the engine test page's "Save file log",
// written to tools/dev-content/out/<map>-online.json after joining a real server and playing a round).
//   npm run base-list -w @nostalgia/content -- tools/dev-content/out/de_dust2-online.json [valve]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { GameMod } from "@nostalgia/protocol";
import { BASE_LISTS } from "../src/client";
import { baseListFromLog } from "../src/select";

const here = dirname(fileURLToPath(import.meta.url));
const file = process.argv[2];
if (!file) throw new Error("Pass the path of a file-open log.");
const mod: GameMod = process.argv[3] === "valve" ? "valve" : "cstrike";
const log = JSON.parse(readFileSync(resolve(process.cwd(), file), "utf8")) as { opened: string[] };
const list = baseListFromLog(log.opened, mod);
const header = `# Game files any ${mod === "valve" ? "Half-Life" : "Counter-Strike"} match opens, from an engine file-open log (scripts/base-list.ts).\n`;
writeFileSync(join(here, "../data", BASE_LISTS[mod]), header + list.join("\n") + "\n");
console.log(`${list.length} paths written to data/${BASE_LISTS[mod]}`);
