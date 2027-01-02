// The play page's server side, which Nostalgia Server's Docker image mounts at /play/ (apps/server/src/web/play.ts): the
// page, the server it joins (server.json), the game's content (packages/content).
import { readFileSync } from "node:fs";
import type { OutgoingHttpHeaders, ServerResponse } from "node:http";
import { join, resolve, sep } from "node:path";
import {
  buildFiles,
  contentReply,
  createContentHost,
  GAME_CONTENT,
  keepManifests,
  parseFileList,
  pluginPrecache,
  sendContent,
} from "@nostalgia/content/node";
import { catalog } from "../../../server/src/games/cs16/amxx.ts";
import type { PlayContext, PlayHost } from "../../../server/src/web/play.ts";
import { addOns } from "./addOns";

/** The play folder's layout, as scripts/build.ts writes it. */
export const LAYOUT = {
  page: "page",
  engine: "engine",
  client: "client",
  halflife: "halflife",
  dod: "dod",
} as const;

// As Nostalgia Server's own pages: not framed by other sites, and responses are what they say they are.
const HEADERS: OutgoingHttpHeaders = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-cache",
};

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  // The map pictures: the loading screen's JPEGs, and the radar's, whose PNG mask says where the map is. A mask that
  // doesn't load hides its whole picture. War3FT's race portraits are WebP (apps/web lib/game/match/war3Art.ts).
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

/** The page file a decoded request path names, or undefined for one outside the page folder. */
export function pageFile(page: string, path: string): string | undefined {
  const file = resolve(page, path === "" ? "index.html" : path);
  return file.startsWith(resolve(page) + sep) ? file : undefined;
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer): void {
  res.writeHead(status, { ...HEADERS, "Content-Type": type, "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

const json = (res: ServerResponse, status: number, value: unknown) =>
  send(res, status, "application/json; charset=utf-8", JSON.stringify(value));

export function createPlayHost(context: PlayContext): PlayHost {
  const { dir, mod } = context;
  const host = createContentHost({
    mod,
    game: context.game,
    server: context.server,
    pack: addOns(context),
    ...buildFiles(
      {
        engine: join(dir, LAYOUT.engine),
        client: join(dir, LAYOUT.client),
        halflife: join(dir, LAYOUT.halflife),
        dod: join(dir, LAYOUT.dod),
      },
      mod,
    ),
    base: parseFileList(readFileSync(join(dir, GAME_CONTENT[mod].baseList), "utf8")),
    // None of the other games' plugins needs a file the game doesn't already send.
    precache: () => (mod === "cstrike" ? pluginPrecache(context.server, catalog) : []),
  });
  const manifest = keepManifests(host.manifest);
  // Only while players can join: a server that is starting still changes its files.
  const content = { ...host, manifest: (map: string) => manifest(map, context.running() && context.run?.()) };

  return {
    request(_req, res, pathname, query) {
      let path: string;
      try {
        path = decodeURIComponent(pathname);
      } catch {
        return send(res, 400, "text/plain; charset=utf-8", "Bad path");
      }
      if (path === "server.json") {
        const server = context.running();
        return server ? json(res, 200, server) : json(res, 503, { error: "The server isn't running." });
      }
      if (path.startsWith("content/")) {
        try {
          return sendContent(res, contentReply(content, path.slice("content/".length), query), HEADERS);
        } catch (error) {
          return send(res, 500, "text/plain; charset=utf-8", error instanceof Error ? error.message : String(error));
        }
      }
      const file = pageFile(join(dir, LAYOUT.page), path);
      const type = file && TYPES[file.slice(file.lastIndexOf("."))];
      let body: Buffer | undefined;
      try {
        body = file && type ? readFileSync(file) : undefined;
      } catch {
        body = undefined;
      }
      if (!body || !type) return send(res, 404, "text/plain; charset=utf-8", "Not found");
      send(res, 200, type, body);
    },
  };
}
