// The window's own origin, app://nostalgia. It serves the pages (dist/ui: the launcher, the game page, their scripts,
// styles and map pictures) and, under content/<host>_<port>/, each server's content (content.ts). Having one origin
// keeps the player profiles the pages keep in localStorage the same on both, and the game's fetches need no CORS.
// Nothing here reads outside the ui folder and the folders a content host was given.
import { createReadStream, promises as fs } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import type { ContentReply } from "@nostalgia/content/node";
import { CLIENT_ORIGIN, COUNTRY_PATH, CountryReply, LISTED_GAMES } from "@nostalgia/protocol";
import { isDirect } from "@nostalgia/protocol/joins";
import { GAME_PAGES } from "../shared/pages";
import type { ServerContent } from "./content";
import { WEBSITE } from "@nostalgia/protocol/website";

export const APP_ORIGIN = CLIENT_ORIGIN;
export const [APP_SCHEME, APP_HOST] = CLIENT_ORIGIN.split("://") as [string, string];
/** The pages that connect to a server themselves, such as Quake III Arena's. */
const DIRECT_PAGES = LISTED_GAMES.filter(isDirect).map((game) => GAME_PAGES[game]);
/** The pages that play a game, full screen. */
const GAME_URLS = Object.values(GAME_PAGES).map((page) => `${APP_ORIGIN}/${page}`);

/** Whether the window is on a game's page at `url`, whatever its query or hash. */
export const isGamePage = (url: string): boolean => GAME_URLS.includes(url.split(/[?#]/, 1)[0]!);

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

/**
 * The pages' policy. The engine evaluates the JavaScript its WebAssembly side modules carry (Emscripten's EM_ASM), so
 * scripts need 'unsafe-eval'; they still come from this origin alone. A page reaches nothing outside it but the hosts in
 * `reach`: the site and Counter-Strike's servers are the main process's to reach, and a page that connects by itself, such
 * as Quake III Arena's, does so to the hosts of the servers got ready for it (host.ts), no other.
 */
export const pagePolicy = (reach: readonly string[] = []): string =>
  [
    "default-src 'self'",
    "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    ["connect-src 'self' blob: data:", ...reach].join(" "),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

const COMMON = { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache" };

const plain = (status: number, text: string) =>
  new Response(text, { status, headers: { ...COMMON, "Content-Type": "text/plain; charset=utf-8" } });

async function fileResponse(file: string, headers: Record<string, string> = {}): Promise<Response> {
  const stat = await fs.stat(file).catch(() => null);
  if (!stat?.isFile()) return plain(404, "Not found");
  const body = Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      ...COMMON,
      ...headers,
      "Content-Type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": String(stat.size),
    },
  });
}

/** A content host's reply as a response (packages/content sendContent, for fetch). */
export function contentResponse(reply: ContentReply): Promise<Response> | Response {
  switch (reply.kind) {
    case "json":
      return new Response(JSON.stringify(reply.body), {
        headers: { ...COMMON, "Content-Type": "application/json; charset=utf-8" },
      });
    case "bytes":
      // A copy the response owns: the host's bytes may sit in a buffer shared with others.
      return new Response(new Uint8Array(reply.data), {
        headers: { ...COMMON, "Content-Type": "application/octet-stream" },
      });
    case "missing":
      return plain(404, "Not found");
    case "file":
      return fileResponse(reply.file);
  }
}

/** The file of the ui folder a decoded path names, or undefined for one outside it. */
export function pageFile(ui: string, path: string): string | undefined {
  const root = resolve(ui);
  const file = resolve(root, path === "" ? "index.html" : path);
  return file.startsWith(root + sep) ? file : undefined;
}

export type SchemeOptions = {
  fetchCountry?: (url: string, init: RequestInit) => Promise<Response>;
  /** The pages' folder. */
  ui: string;
  /** The hosts a page that connects by itself may reach. */
  reachable?: () => readonly string[];
  /** The content of the server whose folder is named `server` (paths.ts serverFolder), once a join prepared it. */
  content: (server: string) => ServerContent | undefined;
};

/** Answers the window's requests to app://nostalgia (Electron's protocol.handle). */
export function createAppScheme({
  ui,
  content,
  fetchCountry,
  reachable = () => [],
}: SchemeOptions): (request: Request) => Promise<Response> {
  return async (request) => {
    const url = new URL(request.url);
    if (url.host !== APP_HOST) return plain(404, "Not found");
    if (request.method !== "GET" && request.method !== "HEAD") return plain(405, "Not allowed");
    // Keep the renderer local. Only this fixed URL can be queried, without cookies or game data.
    if (url.pathname === COUNTRY_PATH && fetchCountry) {
      try {
        const reply = await fetchCountry(`${WEBSITE}${COUNTRY_PATH}`, {
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(1500),
        });
        if (reply.ok)
          return Response.json(CountryReply.parse(await reply.json()), { headers: { "Cache-Control": "no-store" } });
      } catch {
        // A missing flag should never block a game.
      }
      return plain(503, "Country unavailable");
    }
    let path: string;
    try {
      path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    } catch {
      return plain(400, "Bad path");
    }
    const served = /^content\/([^/]+)\/(.+)$/.exec(path);
    if (served) {
      const server = content(served[1] ?? "");
      return server ? contentResponse(server.reply(served[2] ?? "", url.searchParams)) : plain(404, "Not found");
    }
    const file = pageFile(ui, path);
    if (!file) return plain(404, "Not found");
    if (!file.endsWith(".html")) return fileResponse(file);
    const reach = DIRECT_PAGES.includes(path) ? reachable() : [];
    return fileResponse(file, { "Content-Security-Policy": pagePolicy(reach) });
  };
}
