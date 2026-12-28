// A game server's content for the browser client (packages/protocol ContentManifest): the files each map needs, from
// Valve's game data, the engine and client builds, and the server's own files. tools/dev-content serves it in
// development and Nostalgia Server's play page (apps/play) in its Docker image. Node only.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import {
  GameManifest,
  ContentManifest,
  type ContentFile,
  type EngineModuleName,
  type GameMod,
  GamePath,
  screenImages,
} from "@nostalgia/protocol";
import { entityResources, externalTextures, readEntities, readMapInfo } from "./bsp";
import { indexFiles, resolve as resolveFile, resolvePrecache, selectMapFiles, type FileIndex } from "./select";
import { trimWad } from "./wad";

export type ContentSources = {
  /** The game the server runs: Counter-Strike unless given. */
  mod?: GameMod;
  /** A trusted folder holding valve/ and cstrike/: Valve's game data. Read only. */
  game: string;
  /**
   * Trusted folders laid out as cstrike/ that the game server reads above Valve's game data, each above the ones after
   * it: Nostalgia's map pack (maps and their files), Nostalgia's skies above that (skies.ts), and for Nostalgia's game
   * client a server's own files above both. Their files are game files to clients, sent with the maps that need them. Read only.
   */
  pack?: string | readonly string[];
  /** The game server's own folder of its game, where its plugins and their files are. */
  server: string;
  /** The engine's and the game client's WebAssembly modules (client.ts buildFiles). */
  engine: Record<EngineModuleName, string>;
  /** Packs that ship with the engine and client builds rather than with the game, by game path. */
  extras: Record<string, string>;
  /** Game files any match opens (data/base-files.txt, read with parseFileList). */
  base: readonly string[];
  /** Files the server's plugins make clients download, relative to the game's folder (pluginPrecache). */
  precache(): string[];
};

export type ContentHost<M = ContentManifest> = {
  /** The files a client needs to play `map`, or undefined when the game data has no such map. */
  manifest(map: string): M | undefined;
  /** The file behind an engine module's name. */
  engineFile(name: string): string | undefined;
  /** The file behind a manifest's game path: an extras pack or a file in the game folder. */
  gameFile(path: string): string | undefined;
  /** The server's file behind a custom path, when it is one clients may see. */
  serverFile(path: string): string | undefined;
  /** A texture WAD a manifest trimmed to one map's textures, by its hash. */
  trimmedWad(sha256: string): Uint8Array | undefined;
};

/** Folders of the server's game directory that clients see; the rest (addons, dlls, configs) stays server-side. */
const CLIENT_DIRS = ["sound", "models", "sprites", "gfx", "maps", "overviews", "resource"];
/** File types a client loads; the engine's own temporary files (.ztmp) and anything else stay out. */
const CLIENT_TYPES = /\.(wav|mp3|mdl|spr|tga|bmp|wad|bsp|res|txt)$/i;
/** Half-Life's story, which no deathmatch server changes to: its chapters, its tutorial and its demo. */
const STORY_MAP = /^(c\d+a\d|t0a0|hldemo)/i;
const MAP_NAME = /^[A-Za-z0-9_\-.]{1,32}$/;
/** Trimmed WADs are kept in memory until clients have fetched them: a few MB per map, the newest up to this much. */
const TRIMMED_BYTES = 64 * 1024 * 1024;

/** The lines of a file list such as data/base-files.txt, without blank lines and # comments. */
export const parseFileList = (text: string): string[] =>
  text.split(/\r?\n/).filter((line) => line && !line.startsWith("#"));

const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

function walk(root: string, dir: string, out: { path: string; size: number }[]): void {
  if (!existsSync(dir)) return;
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, d.name);
    if (d.isDirectory()) walk(root, full, out);
    else if (d.isFile()) out.push({ path: relative(root, full).split(sep).join("/"), size: statSync(full).size });
  }
}

const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;

export function createContentHost(sources: ContentSources): ContentHost {
  const host = createGameContent(sources);
  return {
    ...host,
    engineFile: (name) => (Object.hasOwn(sources.engine, name) ? sources.engine[name as EngineModuleName] : undefined),
    manifest(map) {
      const game = host.manifest(map);
      if (!game) return undefined;
      const engine = Object.fromEntries(
        Object.entries(sources.engine).map(([name, file]) => [name, host.describe(file)]),
      );
      return ContentManifest.parse({ ...game, engine });
    },
  };
}

/** A host without engine builds, optionally restricted to a public subset of the local game installation. */
export function createGameContent(
  sources: Omit<ContentSources, "engine" | "extras"> & {
    extras?: Record<string, string>;
    allow?: (path: string) => boolean;
  },
) {
  const { mod = "cstrike", game, server, extras = {}, pack, allow } = sources;
  const packs: readonly string[] = typeof pack === "string" ? [pack] : (pack ?? []);
  const hashes = new Map<string, { key: string; sha256: string }>();
  const trimmed = new Map<string, Uint8Array>();
  let gameIndex: FileIndex | undefined;
  /** Where the pack's files are, by their game path; any other indexed file is in the game folder. */
  let packFiles = new Map<string, string>();
  const real = (path: string) => packFiles.get(path) ?? join(game, path);

  function sha256File(file: string): string {
    const { size, mtimeMs } = statSync(file);
    const key = `${size}:${mtimeMs}`;
    const hit = hashes.get(file);
    if (hit?.key === key) return hit.sha256;
    const hash = sha256(readFileSync(file));
    hashes.set(file, { key, sha256: hash });
    return hash;
  }

  // The game folder is listed again for each manifest, so game data downloaded after the server started is found. The
  // packs' files come after it, the lowest first, each taking the paths of those under it, as the server's engine
  // finds them first.
  function reindex(): FileIndex {
    const files: { path: string; size: number; extra?: boolean }[] = [];
    for (const dir of mod === "valve" ? ["valve"] : ["valve", "cstrike"]) walk(game, join(game, dir), files);
    packFiles = new Map();
    for (const folder of packs.toReversed()) {
      const added: { path: string; size: number }[] = [];
      walk(folder, folder, added);
      for (const f of added) {
        packFiles.set(`${mod}/${f.path}`, join(folder, f.path));
        files.push({ path: `${mod}/${f.path}`, size: f.size, extra: true });
      }
    }
    gameIndex = indexFiles(allow ? files.filter((f) => allow(f.path)) : files, mod);
    return gameIndex;
  }

  function keepTrimmed(hash: string, data: Uint8Array): void {
    trimmed.delete(hash);
    trimmed.set(hash, data);
    let bytes = 0;
    for (const wad of trimmed.values()) bytes += wad.length;
    for (const [oldest, wad] of trimmed) {
      if (bytes <= TRIMMED_BYTES || oldest === hash) break;
      trimmed.delete(oldest);
      bytes -= wad.length;
    }
  }

  function serverFile(path: string): string | undefined {
    if (!GamePath.safeParse(path).success || !path.startsWith(`${mod}/`)) return undefined;
    const precached = sources.precache().includes(path.slice(mod.length + 1));
    if (!precached && (!CLIENT_DIRS.includes(path.split("/")[1] ?? "") || !CLIENT_TYPES.test(path))) return undefined;
    const file = join(server, path.slice(mod.length + 1));
    return isFile(file) ? file : undefined;
  }

  // A server's folder holds the pack's files too, where it couldn't link them. They are the pack's, sent with their maps.
  function isPacks(path: string): boolean {
    const own = statSync(join(server, path));
    // The game client names a server's own folder as a pack too: its files are the server's.
    return packs.some((folder) => {
      if (folder === server) return false;
      const file = statSync(join(folder, path), { throwIfNoEntry: false });
      return !!file && file.size === own.size && Math.abs(file.mtimeMs - own.mtimeMs) < 2000;
    });
  }

  function customFiles(): ContentFile[] {
    const files: { path: string; size: number }[] = [];
    for (const dir of CLIENT_DIRS) walk(server, join(server, dir), files);
    return files
      .filter((f) => !isPacks(f.path))
      .map((f) => ({ path: `${mod}/${f.path}`, size: f.size }))
      .filter((f) => CLIENT_TYPES.test(f.path) && GamePath.safeParse(f.path).success)
      .map((f) => ({ ...f, sha256: sha256File(join(server, f.path.slice(mod.length + 1))) }));
  }

  type MapNeeds = { wads: string[]; skies: string[]; textures: string[]; entityResources: string[] };
  const needs = new Map<string, { key: string; needs: MapNeeds }>();

  /** What a map takes from the shared files. */
  function needsOf(bsp: Uint8Array): MapNeeds {
    const { wads, sky } = readMapInfo(bsp);
    return { wads, skies: sky ? [sky] : [], textures: externalTextures(bsp), entityResources: entityResources(bsp) };
  }

  /**
   * What `own` and every other deathmatch map take together. A Half-Life server has no plugin to tell the page of a map
   * change ahead, so its engine loads the next map from the files already there: each texture WAD is trimmed to what all
   * the maps use, one 15 MB set that also stays the same from map to map.
   */
  function withOtherMaps(idx: FileIndex, own: MapNeeds): MapNeeds {
    const all = [own];
    for (const [key, { path }] of idx.files) {
      const name = /^valve\/maps\/([^/]+)\.bsp$/.exec(key)?.[1];
      if (!name || STORY_MAP.test(name)) continue;
      const file = real(path);
      const { size, mtimeMs } = statSync(file);
      const stamp = `${size}:${mtimeMs}`;
      let known = needs.get(file);
      if (known?.key !== stamp) {
        try {
          known = { key: stamp, needs: needsOf(readFileSync(file)) };
        } catch {
          // A map cut short on disk is no reason to turn away players of the others.
          continue;
        }
        needs.set(file, known);
      }
      all.push(known.needs);
    }
    const every = (pick: (n: MapNeeds) => string[]) => [...new Set(all.flatMap(pick))].sort();
    return {
      wads: every((n) => n.wads.map((wad) => wad.toLowerCase())),
      skies: every((n) => n.skies),
      textures: every((n) => n.textures),
      entityResources: every((n) => n.entityResources),
    };
  }

  function manifest(map: string): GameManifest | undefined {
    if (!MAP_NAME.test(map)) return undefined;
    const idx = reindex();
    const bspPath = resolveFile(idx, `maps/${map}.bsp`);
    if (!bspPath) return undefined;
    const bsp = readFileSync(real(bspPath));
    const classes = new Set(readEntities(bsp).map((e) => e.classname));
    const lines = (file: string | undefined) => (file ? readFileSync(real(file), "latin1").split(/\r?\n/) : undefined);
    const selection = selectMapFiles(
      idx,
      {
        map,
        ...(mod === "valve" ? withOtherMaps(idx, needsOf(bsp)) : needsOf(bsp)),
        hostages: classes.has("hostage_entity"),
        vip: classes.has("func_vip_safetyzone"),
        resFile: lines(resolveFile(idx, `maps/${map}.res`)),
        detailFile: lines(resolveFile(idx, `maps/${map}_detail.txt`)),
        overviewFile: lines(resolveFile(idx, `overviews/${map}.txt`)),
      },
      // The in-game screens the images are for are Counter-Strike's.
      mod === "cstrike" ? [...sources.base, ...screenImages] : sources.base,
    );

    const precache = resolvePrecache(idx, sources.precache());
    const files: ContentFile[] = [...new Set([...selection.files, ...precache.files])].map((path) => {
      const file = real(path);
      return { path, size: statSync(file).size, sha256: sha256File(file) };
    });
    for (const { path, textures } of selection.trim) {
      const { data } = trimWad(readFileSync(real(path)), textures);
      const hash = sha256(data);
      keepTrimmed(hash, data);
      files.push({ path, size: data.length, sha256: hash });
    }
    for (const [path, file] of Object.entries(extras))
      files.push({ path, size: statSync(file).size, sha256: sha256File(file) });

    const custom = customFiles();
    for (const rel of precache.missing) {
      const path = `${mod}/${rel}`;
      const file = serverFile(path);
      if (file && !custom.some((f) => f.path === path))
        custom.push({ path, size: statSync(file).size, sha256: sha256File(file) });
    }
    return GameManifest.parse({ version: 1, map, files, custom });
  }

  return {
    manifest,
    serverFile,
    engineFile: () => undefined,
    describe: (file: string) => ({ size: statSync(file).size, sha256: sha256File(file) }),
    gameFile(path: string) {
      if (!GamePath.safeParse(path).success) return undefined;
      if (Object.hasOwn(extras, path)) return extras[path];
      const found = (gameIndex ?? reindex()).files.get(path.toLowerCase())?.path;
      return found ? real(found) : undefined;
    },
    trimmedWad: (hash: string) => trimmed.get(hash),
  };
}
