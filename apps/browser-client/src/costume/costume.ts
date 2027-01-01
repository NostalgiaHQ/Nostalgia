// Players who come from one of the games' own sites (packages/protocol/src/gameSites.ts) see the play page in that
// site's clothes: its windows, lettering and mark, always dark. The match itself looks the same for everyone.
import type { ListedGame } from "@nostalgia/protocol";
import { type FromSite, type GameSite, siteFrom } from "@nostalgia/protocol/gameSites";

/** The site whose costume the page wears: the one its query names, if this page plays that site's game. */
export function costumeOf(search: string, games: readonly ListedGame[]): GameSite | undefined {
  const site = siteFrom(search);
  return site && games.includes(site.game) ? site : undefined;
}

/**
 * Puts the costume on `root`, whose styles are in page.scss, quake3.scss and et.scss, before anything is drawn. OpenArena's
 * are its screen's own (apps/web/components/openarena/_costume.scss).
 */
export function wear(site: GameSite | undefined, root: Pick<HTMLElement, "dataset">): void {
  if (site) root.dataset.costume = site.id;
}

/** The tab's title for a server, under the name of the site its player knows. */
export const titleOf = (server: string, site?: FromSite): string => `${server} · ${site?.host ?? "Nostalgia"}`;
