// The public game port only serves the current match. No web UI, executable modules or local configs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bundleIn,
  type ContentReply,
  contentReply,
  createGameContent,
  GAME_CONTENT,
  parseFileList,
  pluginPrecache,
  withBundles,
} from "@nostalgia/content/node";
import type { GameManifest } from "@nostalgia/protocol";
import { catalog } from "../../../server/src/games/cs16/catalog.ts";
import { clientPath } from "../../../server/src/main/downloads.ts";
import type { PlayContext } from "../../../server/src/web/play.ts";
import { addOns } from "./addOns";

export function createDirectContent(context: PlayContext) {
  const base = parseFileList(readFileSync(join(context.dir, GAME_CONTENT[context.mod].baseList), "utf8")).filter(
    (path) => !/\.(cfg|rc|tmp)$/i.test(path),
  );
  const stock = new Set(base.map((path) => path.toLowerCase()));
  const files = createGameContent({
    mod: context.mod,
    game: context.game,
    server: context.server,
    pack: addOns(context),
    base,
    allow: (path) =>
      /^valve\/logos\/[a-z0-9_-]+\.bmp$/i.test(path) ||
      stock.has(path.toLowerCase()) ||
      !!clientPath(path.slice(path.indexOf("/"))),
    precache: () => (context.mod === "cstrike" ? pluginPrecache(context.server, catalog) : []),
  });
  const content = withBundles(files, context.bundles, [...base, ...GAME_CONTENT[context.mod].screens]);
  let cached: GameManifest | undefined;
  let checked = 0;
  return (pathname: string, query: URLSearchParams): ContentReply | Promise<ContentReply> => {
    const current = context.running();
    const miss = { kind: "missing" } as const;
    if (!current) return miss;
    if (pathname === "server.json") return { kind: "json", body: current };
    if (!pathname.startsWith("content/")) return miss;
    let path: string;
    try {
      path = decodeURIComponent(pathname.slice("content/".length));
    } catch {
      return miss;
    }
    if (path === "manifest.json") {
      if (query.get("map") !== current.map) return miss;
      if (!cached || cached.map !== current.map || Date.now() - checked > 60000) {
        cached = content.manifest(current.map);
        checked = Date.now();
      }
      return cached ? { kind: "json", body: cached } : miss;
    }
    const bundle = bundleIn(path);
    if (bundle) return content.bundle(bundle);
    if (path.startsWith("custom/") && !cached?.custom.some((file) => file.path === path.slice(7))) return miss;
    return contentReply(content, path, query);
  };
}
