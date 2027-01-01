// Where a request to one of the sites goes, as a function of its address, so tests need no Worker.
import { type FromSite, GAME_SITES, LIST_SITE, siteAt, siteUrl } from "@nostalgia/protocol/gameSites";
import { WEBSITE } from "@nostalgia/protocol/website";
import { files, robots, sitemap } from "./identity";

export type Route =
  | { kind: "page"; site: FromSite }
  | { kind: "list" }
  | { kind: "text"; type: string; body: string }
  | { kind: "redirect"; to: string }
  /** A file: the one asked for, or `path`, one of the site's own at an address they all share. */
  | { kind: "file"; path?: string };

/** Every site, by the folder the build keeps it in. */
const FOLDERS = new Map<string, FromSite>([...Object.values(GAME_SITES), LIST_SITE].map((site) => [site.id, site]));
/** What frag16.com had while it was Nostalgia's own site, and which that site still has, at the same addresses. */
const MOVED = /^\/(?:(?:games|docs|host|downloads|play)(?:\/|$)|install\.sh$)/;
const LOCAL = new Set(["localhost", "127.0.0.1"]);

/**
 * A domain's front page is its own site. The build keeps each site in a folder, which on the domains leads to the
 * site's own address; in local development, which has one host, the folder is how to open it.
 */
export function route(url: URL): Route {
  const site = siteAt(url.hostname);
  if (site && url.protocol === "http:")
    return { kind: "redirect", to: siteUrl(site) + url.pathname.slice(1) + url.search };
  if (url.pathname === "/api/servers") return { kind: "list" };
  const folder = /^\/([a-z0-9]+)\/$/.exec(url.pathname)?.[1];
  const named = folder ? FOLDERS.get(folder) : undefined;
  if (named)
    return site || !LOCAL.has(url.hostname) ? { kind: "redirect", to: siteUrl(named) } : { kind: "page", site: named };
  if (site?.id === LIST_SITE.id) {
    if (/^\/servers\/?$/.test(url.pathname)) return { kind: "redirect", to: siteUrl(site) };
    if (MOVED.test(url.pathname)) return { kind: "redirect", to: WEBSITE + url.pathname + url.search };
  }
  const own = site ?? GAME_SITES.cstrike;
  if (url.pathname === "/") return { kind: "page", site: own };
  if (url.pathname === "/robots.txt") return { kind: "text", type: "text/plain; charset=utf-8", body: robots(own) };
  if (url.pathname === "/sitemap.xml") return { kind: "text", type: "application/xml", body: sitemap(own) };
  // Where a browser or a search engine looks without reading the page.
  if (url.pathname === "/favicon.ico") return { kind: "file", path: files(own).ico };
  if (url.pathname === "/apple-touch-icon.png") return { kind: "file", path: files(own).touch };
  return { kind: "file" };
}
