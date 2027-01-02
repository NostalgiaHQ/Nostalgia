// The Worker of the games' sites and of frag16.com, which lists every game's servers: the front page of the domain it's
// asked at, with the servers written into it, and the main site's server list on the site's own origin. Cloudflare serves
// the other files without it.
import { type FromSite, LIST_SITE } from "@nostalgia/protocol/gameSites";
import { WEBSITE } from "@nostalgia/protocol/website";
import { LIST_PATH } from "@nostalgia/site/src/lib/site";
import { fillings } from "./lib/fill";
import { listFillings } from "./lib/frag16/fill";
import { route } from "./lib/route";
import type { Server } from "./lib/view";

type Env = { ASSETS: Fetcher; REGISTRY: Fetcher };

/** How long a page is kept, in seconds: as long as the main site keeps the list. */
const MAX_AGE = 30;
const HEADERS = {
  "content-security-policy": "frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

/** The main site's list, straight from its Worker. */
const askList = (env: Env): Promise<Response> => env.REGISTRY.fetch(`${WEBSITE}${LIST_PATH}`);

/** The page with its servers. When the list can't be read it goes out as built, and its own script asks again. */
async function page(site: FromSite, url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cache = caches.default;
  const key = new Request(new URL(`/${site.id}/`, url));
  const cached = await cache.match(key);
  if (cached) return cached;
  const built = await env.ASSETS.fetch(key);
  if (!built.ok) return built;
  const headers = new Headers({ "content-type": "text/html; charset=utf-8", ...HEADERS });
  let servers: Server[];
  try {
    const answer = await askList(env);
    if (!answer.ok) throw new Error(`The list answered ${answer.status}.`);
    servers = (await answer.json<{ servers: Server[] }>()).servers;
  } catch (error) {
    console.error("The servers couldn't be written into the page.", error);
    headers.set("cache-control", "no-store");
    return new Response(built.body, { headers });
  }
  const places = site.id === LIST_SITE.id ? listFillings(servers) : fillings(site, servers);
  const rewriter = new HTMLRewriter();
  for (const { selector, write } of places) rewriter.on(selector, { element: write });
  headers.set("cache-control", `public, max-age=${MAX_AGE}`);
  const filled = rewriter.transform(new Response(built.body, { headers }));
  ctx.waitUntil(cache.put(key, filled.clone()));
  return filled;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Not allowed.", { status: 405 });
    const url = new URL(request.url);
    const to = route(url);
    switch (to.kind) {
      case "page":
        return page(to.site, url, env, ctx);
      case "list":
        return askList(env);
      case "text":
        return new Response(to.body, { headers: { "content-type": to.type } });
      case "redirect":
        return Response.redirect(to.to, 301);
      case "file":
        return env.ASSETS.fetch(to.path ? new Request(new URL(to.path, url), request) : request);
    }
  },
} satisfies ExportedHandler<Env>;
