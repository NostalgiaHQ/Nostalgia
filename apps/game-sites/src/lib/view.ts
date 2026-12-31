// The list's logic, apart from the page: which servers a site shows, which of them match, and in what order.
import type { ListedGameServer } from "@nostalgia/protocol";
import type { GameSite } from "@nostalgia/protocol/gameSites";
import { hostingCountry } from "@nostalgia/site/src/lib/country";
import { MODE_TILES, type ModeTile } from "@nostalgia/site/src/lib/games";
import { isFull, type ModeFilter, MODES, people } from "@nostalgia/site/src/lib/servers";

export type Server = ListedGameServer;
export const SORT_KEYS = ["name", "mode", "map", "country", "players"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type View = {
  mode: ModeFilter;
  /** Only servers on this map; "" for any. */
  map: string;
  query: string;
  /** Only servers with a free place. */
  free: boolean;
  /** Only servers somebody plays on. */
  busy: boolean;
  by: SortKey;
  dir: "ascending" | "descending";
};
/** Every server. */
export const NO_FILTER = { mode: "all", map: "", query: "", free: false, busy: false } as const;
export const FIRST_VIEW: View = { ...NO_FILTER, by: "players", dir: "descending" };

/** The game's modes, in the main site's order. */
export const modesOf = ({ game }: Pick<GameSite, "game">): ModeTile[] =>
  MODE_TILES.filter((tile) => tile.game === game);

/** The site's servers: its game's, and only those a browser can join (they sent their certificate's fingerprint). */
export const serversOf = (site: Pick<GameSite, "game">, servers: readonly Server[]): Server[] =>
  servers.filter(({ game, fingerprints }) => game === site.game && Boolean(fingerprints?.length));

export const modeName = ({ mode }: Pick<Server, "mode">): string =>
  MODE_TILES.find((tile) => tile.mode === mode)?.name ?? MODES[mode];

/** The country as a column shows it: without the article it has in a sentence. Empty for an unknown one. */
export const countryName = ({ country }: Pick<Server, "country">): string =>
  hostingCountry(country)?.name.replace(/^the /, "") ?? "";

const COMPARE: Record<SortKey, (a: Server, b: Server) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  mode: (a, b) => modeName(a).localeCompare(modeName(b)),
  map: (a, b) => a.map.localeCompare(b.map),
  // Unknown countries after the known ones, whichever way the names run.
  country: (a, b) => countryName(a).localeCompare(countryName(b)),
  players: (a, b) => people(a) - people(b) || a.players - b.players,
};

/** The servers that match, in the view's order. Ties go to the most people, then by name. */
export function shown(servers: readonly Server[], view: View): Server[] {
  const words = view.query.toLowerCase().split(/\s+/).filter(Boolean);
  const sign = view.dir === "ascending" ? 1 : -1;
  return servers
    .filter((server) => {
      if (view.mode !== "all" && server.mode !== view.mode) return false;
      if (view.map && server.map !== view.map) return false;
      if (view.free && isFull(server)) return false;
      if (view.busy && people(server) === 0) return false;
      const text = `${server.name} ${server.map} ${modeName(server)} ${countryName(server)}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => {
      if (view.by === "country" && !countryName(a) !== !countryName(b)) return countryName(a) ? -1 : 1;
      return (
        sign * COMPARE[view.by](a, b) ||
        people(b) - people(a) ||
        a.name.localeCompare(b.name) ||
        a.address.localeCompare(b.address)
      );
    });
}

/** A click on a column: the other direction on the current one, or that column's own first. */
export function sortedBy(view: View, by: SortKey): View {
  if (view.by === by) return { ...view, dir: view.dir === "ascending" ? "descending" : "ascending" };
  return { ...view, by, dir: by === "players" ? "descending" : "ascending" };
}

/** Anyone can join now: it has a free place, and no password. */
const isOpen = (server: Server): boolean => !isFull(server) && !server.locked;

/** The server to have selected: the one chosen while it's shown, or the first anyone can join. */
export const selected = (list: readonly Server[], address?: string): Server | undefined =>
  list.find((server) => server.address === address) ?? list.find(isOpen) ?? list[0];

/** Where Quick play goes: the fullest server with a free place and no password. */
export const quickest = (servers: readonly Server[]): Server | undefined =>
  shown(servers.filter(isOpen), FIRST_VIEW)[0];
