// Which server a play page joins, and where. A link names a game address only: the site's own registry says whether that
// server is listed, and gives the port and certificates of its direct connection.
import { servicePath } from "@nostalgia/protocol";
import { FROM, type FromSite, type GameSite, isFromList, LIST_SITE, siteUrl } from "@nostalgia/protocol/gameSites";
import { formatServerAddress, parseServerAddress } from "./contract";

export type Get = (url: string, init: RequestInit) => Promise<Response>;

/** What the list says of a server, whatever its game. */
type Entry = { address: string; servicePort?: number | undefined; fingerprints?: string[] | undefined };

export type Place<S extends Entry> = {
  address: string;
  port: number;
  /** The server on the list. */
  entry: S;
  /** Where its host answers the page, over WebTransport. */
  base: string;
  fingerprints: string[];
};

/** The server the page's query names, among those of `list`; undefined for one that isn't there or takes no web play. */
export async function findPlace<S extends Entry>(
  search: string,
  list: () => Promise<readonly S[]>,
  local = false,
): Promise<Place<S> | undefined> {
  const target = parseServerAddress(new URLSearchParams(search).get("server") ?? "");
  if (!target) return undefined;
  const address = formatServerAddress(target);
  const entry = (await list()).find((s) => s.address === address);
  if (!entry?.servicePort || !entry.fingerprints?.length || target.port === entry.servicePort) return undefined;
  if (target.host.startsWith("127.") && !(local && target.host === "127.0.0.1")) return undefined;
  const base = `https://${target.host}:${entry.servicePort}${servicePath(target.port)}`;
  return { address, port: target.port, entry, base, fingerprints: entry.fingerprints };
}

/** The page runs on the developer's own computer, where servers on this computer may be joined too. */
export const isLocal = (hostname: string): boolean => ["127.0.0.1", "localhost"].includes(hostname);

/** Where a player came from: the site whose costume the page wears, or the page with every game's servers. */
export const cameFrom = (search: string, site?: GameSite): FromSite | undefined =>
  site ?? (isFromList(search) ? LIST_SITE : undefined);

/**
 * Where the pages go back to: this site's list, or the site that a player came from. That one can't be told
 * why a match ended, so the page says it before the player goes.
 */
export const exitTo = (site?: FromSite): { href: string; label: string; stays: boolean } =>
  site
    ? { href: siteUrl(site), label: `Back to ${site.host}`, stays: true }
    : { href: "/servers/", label: "Back to servers", stays: false };

/**
 * The link the Esc menu's Copy invite link copies: this page, at `page` (its address without query or hash), for the
 * server at `address`. Anyone opening it joins the same server, on the page as the player who sent it sees it.
 */
export const inviteLink = (page: string, address: string, site?: FromSite): string =>
  `${page}?server=${address}${site ? `&${FROM}=${site.id}` : ""}`;
