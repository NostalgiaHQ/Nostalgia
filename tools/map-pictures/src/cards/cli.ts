// Draws the maps' pictures for frag16.com's list (apps/game-sites), for the games whose maps have none of the other kind
// (../cli.ts draws Counter-Strike's). It only reads the game's files: none is copied anywhere.
//   npm run map-cards -- <game> <folder> [--map <name>]...
// <game> is hldm or dod, with <folder> the one that has valve/ and dod/ in it, or quake3 or openarena, with <folder> the
// one that has the game's .pk3 files in it.
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { readMapInfo } from "@nostalgia/content";
import sharp from "sharp";
import { drawMap, LOOK } from "../pictures";
import { readQuake3Map } from "../quake3/bsp";
import { drawQuake3Map, gameShaders } from "../quake3/picture";
import { openPacks } from "../quake3/pk3";
import type { Frame } from "../raster";
import { resample } from "../resample";
import { expose } from "./expose";

const SIZE = { width: 640, height: 400 };
const OUT = resolve(import.meta.dirname, "../../../../apps/game-sites/src/assets/maps");

type Drawn = { frame: Frame; missing: string[] };
type Maps = { names: string[]; draw: (map: string) => Drawn | Promise<Drawn> };

/** The maps in a GoldSrc game's own folder; their textures may come from valve/ too. */
function goldSrcMaps(game: string, mod: string): Maps {
  const folders = [...new Set([join(game, mod), join(game, "valve")])];
  const read = (name: string) => {
    const path = folders.map((folder) => join(folder, name)).find((file) => existsSync(file));
    return path ? readFileSync(path) : undefined;
  };
  const everyWad = folders.flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith(".wad")));
  return {
    names: readdirSync(join(game, mod, "maps"))
      .filter((name) => name.endsWith(".bsp"))
      .map((name) => name.slice(0, -4)),
    draw: (map) => {
      const bsp = read(join("maps", `${map}.bsp`))!;
      const wads = (function* () {
        for (const name of new Set([...readMapInfo(bsp).wads, ...everyWad])) {
          const wad = read(name);
          if (wad) yield wad;
        }
      })();
      return drawMap(bsp, wads);
    },
  };
}

/** The maps in an id Tech 3 game's packs. */
function packedMaps(folder: string): Maps {
  const files = openPacks(folder);
  const shaders = gameShaders(files);
  return {
    names: files.names.flatMap((name) => /^maps\/([^/]+)\.bsp$/.exec(name)?.[1] ?? []),
    draw: (map) =>
      drawQuake3Map(readQuake3Map(files.read(`maps/${map}.bsp`)!), files, shaders, SIZE.width / SIZE.height),
  };
}

const GAMES: Readonly<Record<string, (folder: string) => Maps>> = {
  hldm: (folder) => goldSrcMaps(folder, "valve"),
  dod: (folder) => goldSrcMaps(folder, "dod"),
  quake3: packedMaps,
  openarena: packedMaps,
};

const [game = "", folder, ...rest] = process.argv.slice(2);
const open = GAMES[game];
if (!open || !folder) {
  console.error(`Usage: npm run map-cards -- <${Object.keys(GAMES).join("|")}> <folder> [--map <name>]...`);
  process.exit(2);
}
const only = rest.filter((_, i) => rest[i - 1] === "--map");
// npm runs the script in the tool's folder; paths on the command line are from where npm was run.
const maps = open(resolve(process.env.INIT_CWD ?? process.cwd(), folder));
mkdirSync(join(OUT, game), { recursive: true });
for (const map of maps.names.filter((name) => !only.length || only.includes(name)).sort()) {
  const { frame, missing } = await maps.draw(map);
  const { width, height } = SIZE;
  const pixels = resample(expose(frame), width, height, LOOK.fit.backdrop, LOOK.background);
  const { size } = await sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ quality: 74 })
    .toFile(join(OUT, game, `${map}.webp`));
  console.log(`${map}: ${Math.round(size / 1024)} KB${missing.length ? `, missing: ${missing.join(" ")}` : ""}`);
}
