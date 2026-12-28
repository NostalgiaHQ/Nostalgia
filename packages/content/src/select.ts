// Which game files a browser needs to play one map. Pure: works on a file index, so it runs without a disk.
import type { GameMod } from "@nostalgia/protocol";

/** WADs every map loads whole (HUD, decals, fonts, sprays); texture WADs are trimmed to the map's textures. */
export const FULL_WADS = new Set([
  "decals.wad",
  "cached.wad",
  "gfx.wad",
  "fonts.wad",
  "spraypaint.wad",
  "tempdecal.wad",
]);

/** Game-relative lookups resolve in the mod first, then in the base game, as the engine does. */
const FOLDERS: Readonly<Record<GameMod, readonly GameMod[]>> = { cstrike: ["cstrike", "valve"], valve: ["valve"] };

/**
 * The sounds sent whichever map is played, by folder, since they load on demand: all of Counter-Strike's (its radio and
 * weapons), and of Half-Life's those a deathmatch can play. Its other 60 MB are the story's voices and monsters.
 */
const SOUNDS: Readonly<Record<GameMod, RegExp>> = {
  cstrike: /^cstrike\/sound\//,
  valve: /^valve\/sound\/(buttons|common|debris|doors|fans|hornet|items|plats|player|squeek|turret|weapons)\//,
};
/** Half-Life's player models: players pick theirs, so any can be in a match. The server names Counter-Strike's. */
const PLAYER_MODELS = /^valve\/models\/player\/([^/]+)\/\1\.(mdl|bmp)$/;

/** A file in the game data: its real path and size. `extra` marks an add-on's file (a map pack's), not the game's. */
export type IndexedFile = { path: string; size: number; extra?: boolean };

export type FileIndex = {
  /** The game being played. */
  mod: GameMod;
  /** Every file in the game data, by lower-case path (`cstrike/sound/x.wav`). */
  files: Map<string, IndexedFile>;
};

export type MapContext = {
  map: string;
  wads: string[];
  /** Sky names: the map's own, and those of the maps a Half-Life server can change to (host.ts). */
  skies: readonly string[];
  textures: string[];
  /** Paths named by the map's entities, relative to the game (`models/x.mdl`, `sound/x.wav`). */
  entityResources: string[];
  /** Whether the map has hostages or a VIP, whose models the server precaches. */
  hostages: boolean;
  vip: boolean;
  /** Lines of maps/<map>.res (custom resources), if the map has one. */
  resFile?: string[];
  /** Lines of maps/<map>_detail.txt, if the map has one. */
  detailFile?: string[];
  /** Lines of overviews/<map>.txt, the spectator's map overview, if the map has one. */
  overviewFile?: string[];
};

export type Selection = {
  /** Real paths to ship as they are. */
  files: string[];
  /** Texture WADs to ship trimmed to these textures. */
  trim: { path: string; textures: string[] }[];
};

/** The files by lower-case path. A later file takes an earlier one's path, as an add-on's file the game's. */
export function indexFiles(list: Iterable<IndexedFile>, mod: GameMod = "cstrike"): FileIndex {
  const files = new Map<string, IndexedFile>();
  for (const f of list) files.set(f.path.toLowerCase(), f);
  return { mod, files };
}

/** The real path of a game-relative file, looked up in the game's folder, then in Half-Life's under it. */
export function resolve(index: FileIndex, relative: string): string | undefined {
  const rel = relative.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
  if (rel.split("/").includes("..")) return undefined;
  for (const game of FOLDERS[index.mod]) {
    const hit = index.files.get(`${game}/${rel}`);
    if (hit) return hit.path;
  }
  return undefined;
}

/**
 * The file a model keeps its textures in, game-relative, when they aren't inside it: the engine opens `<name>T.mdl` with
 * `<name>.mdl` (the hostages' `models/scientist.mdl` keeps all 31 of its textures in `scientistT.mdl`). Undefined for
 * anything but a model.
 */
export const modelTextureFile = (relative: string): string | undefined =>
  /\.mdl$/i.test(relative) ? relative.replace(/\.mdl$/i, "T.mdl") : undefined;

/**
 * The pictures an overview file (overviews/<map>.txt) names, one per layer, game-relative: `IMAGE "overviews/x.tga"`.
 * The game loads these, whatever their type, and no other picture for the overview.
 */
export function overviewImages(lines: readonly string[]): string[] {
  // The game reads the file as tokens, so a layer may sit on one line: `layer { image overviews/x.bmp }`.
  const text = lines.map((line) => line.replace(/\/\/.*$/, "")).join("\n");
  return Array.from(text.matchAll(/(?:^|[\s{}])image\s+(?:"([^"]*)"|([^\s{}"]+))/gi), (m) => m[1] ?? m[2] ?? "").filter(
    Boolean,
  );
}

/** `relative` without its game folder (`valve/models/x.mdl` is `models/x.mdl`). */
const gameRelative = (path: string): string => path.slice(path.indexOf("/") + 1);

/** The sky the engine draws for a map that names none, or one that isn't whole. */
const FALLBACK_SKY = "desert";

/** A sky's files: its TGAs when it has all six, which the engine looks for first, or whatever it has. */
function skyFiles(index: FileIndex, sky: string): { files: string[]; whole: boolean } {
  const sides = (ext: string) =>
    ["up", "dn", "lf", "rt", "ft", "bk"].flatMap((side) => resolve(index, `gfx/env/${sky}${side}.${ext}`) ?? []);
  const tga = sides("tga");
  if (tga.length === 6) return { files: tga, whole: true };
  const bmp = sides("bmp");
  return { files: [...tga, ...bmp], whole: bmp.length === 6 };
}

/** The files of the skies `names`, and of the engine's own where one of them can't be drawn. */
function skiesFiles(index: FileIndex, names: readonly string[]): string[] {
  const skies = names.map((name) => skyFiles(index, name));
  if (!skies.length || skies.some((sky) => !sky.whole)) skies.push(skyFiles(index, FALLBACK_SKY));
  return skies.flatMap((sky) => sky.files);
}

/**
 * The files for `context.map`: the shared base list (what a client opens in any match), the game's sounds (SOUNDS) but
 * an add-on's, Half-Life's player models, the map itself with its sky, overview, detail and custom resources,
 * whatever its entities name, and its texture WADs, to be trimmed.
 */
export function selectMapFiles(index: FileIndex, context: MapContext, base: readonly string[]): Selection {
  const files = new Set<string>();
  const add = (path: string | undefined) => {
    if (path) files.add(path);
  };
  const map = context.map.toLowerCase();

  for (const path of base) add(index.files.get(path.toLowerCase())?.path);
  // An add-on's sounds go only with a map that names them, below.
  for (const [key, f] of index.files) {
    if (f.extra) continue;
    if (SOUNDS[index.mod].test(key) || (index.mod === "valve" && PLAYER_MODELS.test(key))) add(f.path);
  }

  // maps/<map>.txt is the map's briefing, which the server sends with the map.
  for (const ext of ["bsp", "res", "txt"]) add(resolve(index, `maps/${map}.${ext}`));
  add(resolve(index, `maps/${map}_detail.txt`));
  add(resolve(index, `overviews/${map}.txt`));
  for (const image of overviewImages(context.overviewFile ?? [])) add(resolve(index, image));
  for (const path of skiesFiles(index, context.skies)) add(path);
  for (const line of context.resFile ?? []) {
    const rel = line.replace(/\/\/.*$/, "").trim();
    if (rel) add(resolve(index, rel));
  }
  for (const line of context.detailFile ?? []) {
    const detail = line.trim().split(/\s+/)[1];
    if (detail) add(resolve(index, `gfx/${detail}.tga`));
  }
  for (const rel of context.entityResources) add(resolve(index, rel));
  if (context.hostages) add(resolve(index, "models/scientist.mdl"));
  if (context.vip) add(resolve(index, "models/player/vip/vip.mdl"));
  // Without its texture file a model draws without skins. Collected first, as adding while iterating would revisit.
  const textureFiles = Array.from(files, (path) => modelTextureFile(gameRelative(path)));
  for (const textures of textureFiles) if (textures) add(resolve(index, textures));

  for (const game of FOLDERS[index.mod]) {
    for (const wad of FULL_WADS) add(index.files.get(`${game}/${wad}`)?.path);
  }
  const trim: Selection["trim"] = [];
  for (const wad of context.wads) {
    const path = resolve(index, wad);
    if (!path) continue;
    if (FULL_WADS.has(wad.toLowerCase())) files.add(path);
    else trim.push({ path, textures: context.textures });
  }
  for (const t of trim) files.delete(t.path);
  return { files: [...files].sort(), trim };
}

/**
 * Turns an engine file-open log into base-list entries: game files any match opens, without map-specific files
 * (maps, skies, WADs, overviews), engine caches and the sounds shipped anyway (SOUNDS). Half-Life's list leaves out its
 * menu's 18 MB of background pictures, which the page's own screens cover.
 */
export function baseListFromLog(opened: readonly string[], mod: GameMod = "cstrike"): string[] {
  const out = new Set<string>();
  for (const raw of opened) {
    const path = raw.replace(/^\/rodir\//, "");
    if (!FOLDERS[mod].some((folder) => path.startsWith(`${folder}/`))) continue;
    const rel = path.slice(path.indexOf("/") + 1).toLowerCase();
    // Engine caches and ids (.fontcache, .xash_id) are hidden; the engine writes them itself.
    if (rel.split("/").some((part) => part.startsWith("."))) continue;
    if (/^(maps|overviews|media|logs|downloads|save)\//.test(rel) || rel.startsWith("gfx/env/")) continue;
    if (mod === "valve" && (rel.startsWith("resource/background/") || PLAYER_MODELS.test(path))) continue;
    if (
      SOUNDS[mod].test(path.toLowerCase()) ||
      rel.endsWith(".wad") ||
      rel.endsWith(".pk3") ||
      rel.endsWith(".log") ||
      !rel.includes(".")
    )
      continue;
    out.add(path);
  }
  return [...out].sort();
}

/**
 * Resolves files a server's plugins precache (game-relative, as in Nostalgia Server's plugin catalog) in the game data:
 * the game's folder first, then valve/. What isn't there is the server's own (returned in `missing`), and may not exist at all:
 * a model's texture file (modelTextureFile) is asked for with every model, as the engine asks for it, though most
 * models keep their textures inside.
 */
export function resolvePrecache(index: FileIndex, paths: readonly string[]): { files: string[]; missing: string[] } {
  const files: string[] = [];
  const missing: string[] = [];
  const asked = new Set<string>();
  const ask = (rel: string, optional: boolean) => {
    if (asked.has(rel.toLowerCase())) return;
    asked.add(rel.toLowerCase());
    const path = resolve(index, rel);
    if (path) files.push(path);
    else if (!optional || !resolve(index, rel.replace(/T\.mdl$/, ".mdl"))) missing.push(rel);
  };
  for (const rel of paths) {
    ask(rel, false);
    const textures = modelTextureFile(rel);
    if (textures) ask(textures, true);
  }
  return { files, missing };
}
