// Where a request to one of the sites goes, as a function of its address, so tests need no Worker.
import { GAME_SITES, type GameSite, type GameSiteId, siteAt, siteUrl } from "@nostalgia/protocol/gameSites";

export type Route =
  | { kind: "page"; site: GameSite }
  | { kind: "list" }
  | { kind: "text"; type: string; body: string }
  | { kind: "redirect"; to: string }
  | { kind: "file" };

const LOCAL = new Set(["localhost", "127.0.0.1"]);

const robots = (site: GameSite) => `User-agent: *\nAllow: /\nSitemap: ${siteUrl(site)}sitemap.xml\n`;
const sitemap = (site: GameSite) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl(site)}</loc></url></urlset>\n`;

/**
 * A domain's front page is its own site. The build keeps each site in a folder, which on the domains leads to the
 * site's own address; in local development, which has one host, the folder is how to open it.
 */
export function route(url: URL): Route {
  const site = siteAt(url.hostname);
  if (site && url.protocol === "http:")
    return { kind: "redirect", to: siteUrl(site) + url.pathname.slice(1) + url.search };
  if (url.pathname === "/api/servers") return { kind: "list" };
  const folder = /^\/([a-z]+)\/$/.exec(url.pathname)?.[1];
  const named = folder && Object.hasOwn(GAME_SITES, folder) ? GAME_SITES[folder as GameSiteId] : undefined;
  if (named)
    return site || !LOCAL.has(url.hostname) ? { kind: "redirect", to: siteUrl(named) } : { kind: "page", site: named };
  const own = site ?? GAME_SITES.cstrike;
  if (url.pathname === "/") return { kind: "page", site: own };
  if (url.pathname === "/robots.txt") return { kind: "text", type: "text/plain; charset=utf-8", body: robots(own) };
  if (url.pathname === "/sitemap.xml") return { kind: "text", type: "application/xml", body: sitemap(own) };
  return { kind: "file" };
}
