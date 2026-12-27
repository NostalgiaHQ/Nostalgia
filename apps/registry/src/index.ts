// The frag16.com Worker: the registry's API under /api/, and the site's pages that show servers, with the servers written
// into them. Cloudflare serves the site's other files (apps/site) without it.
// Cron runs the heartbeat every minute.
import { connect } from "cloudflare:sockets";
import { REGISTRY_PATH } from "@nostalgia/protocol";
import { type Deps, handle, LIST_MAX_AGE, listAddress } from "./api";
import { sweep } from "./heartbeat";
import { cryptoRandom } from "./ids";
import { fillings, showsServers } from "./pages";
import { type Db, listVisible } from "./store";

type Env = {
  DB: D1Database;
  /** "1" in local development, where registrations come from 127.0.0.1. */
  ALLOW_PRIVATE?: string;
  /** The site's static files. Cloudflare serves them itself, except where wrangler.jsonc runs the Worker first. */
  ASSETS?: Fetcher;
};

const deps = (env: Env): Deps => ({
  db: env.DB as unknown as Db,
  dial: (hostname, port) => connect({ hostname, port }),
  random: cryptoRandom,
  now: Date.now,
  allowPrivate: env.ALLOW_PRIVATE === "1",
});

/**
 * A page with the servers in it, kept in Cloudflare's cache for as long as the list is, so most visits neither read the
 * database nor write the page again. When the list can't be read, the page goes out as it was built, and its own script
 * asks for the servers.
 */
async function pageWithServers(url: URL, env: Env & { ASSETS: Fetcher }, ctx: ExecutionContext): Promise<Response> {
  const cache = caches.default;
  const key = new Request(url.origin + url.pathname);
  const cached = await cache.match(key);
  if (cached) return cached;
  // Without the visitor's own headers: a 304 or a part of the file has no page to write in.
  const page = await env.ASSETS.fetch(key);
  if (!page.ok) return page;
  let servers;
  try {
    servers = await listVisible(env.DB as unknown as Db, Date.now());
  } catch (error) {
    console.error("The servers couldn't be written into the page.", error);
    return page;
  }
  const rewriter = new HTMLRewriter();
  for (const { selector, write } of fillings(servers)) rewriter.on(selector, { element: write });
  const headers = new Headers(page.headers);
  // The file's, which the page with servers in it no longer is.
  headers.delete("etag");
  headers.delete("content-length");
  headers.set("cache-control", `public, max-age=${LIST_MAX_AGE}`);
  const filled = rewriter.transform(new Response(page.body, { status: page.status, headers }));
  ctx.waitUntil(cache.put(key, filled.clone()));
  return filled;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      const { ASSETS } = env;
      if (!ASSETS) return new Response("Not found.", { status: 404 });
      const page = request.method === "GET" && showsServers(url.pathname);
      return page ? pageWithServers(url, { ...env, ASSETS }, ctx) : ASSETS.fetch(request);
    }
    // The list changes every few minutes and every visitor asks for it: Cloudflare's cache answers most of them.
    if (request.method === "GET" && url.pathname === REGISTRY_PATH) {
      const cache = caches.default;
      const key = new Request(listAddress(url));
      const cached = await cache.match(key);
      if (cached) return cached;
      const response = await handle(request, deps(env));
      ctx.waitUntil(cache.put(key, response.clone()));
      return response;
    }
    return handle(request, deps(env));
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(sweep(deps(env)).then((result) => console.log("heartbeat", JSON.stringify(result))));
  },
} satisfies ExportedHandler<Env>;
