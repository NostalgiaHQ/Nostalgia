// The logic of frag16.com's list, apart from the page: every game's servers, which of them match, and in what order.
import type { ListedGame } from "@nostalgia/protocol";
import { labelsOf, MODE_TILES } from "@nostalgia/site/src/lib/games";
import { GAME_ORDER, people } from "@nostalgia/site/src/lib/servers";
import { countryName, modeName, type Server } from "../view";

export const SORT_KEYS = ["favourite", "name", "game", "mode", "map", "country", "players"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type Direction = "ascending" | "descending";

export type View = {
  game: ListedGame | "";
  /** A mode's name. Several games have a mode of the same name, and it stands for all of theirs. */
  mode: string;
  /** A country's two letters. */
  country: string;
  query: string;
  /** Only the visitor's favourites. */
  favourites: boolean;
  by: SortKey;
  dir: Direction;
};
/** Every server. */
export const NO_FILTER = { game: "", mode: "", country: "", query: "", favourites: false } as const;
export const FIRST_VIEW: View = { ...NO_FILTER, by: "players", dir: "descending" };

/** The servers a visitor starred, by address: a server gets a new id each time it's listed. */
export type Favourites = ReadonlySet<string>;

/** A browser can join it: it sent its certificate's fingerprint. */
export const inBrowser = ({ fingerprints }: Pick<Server, "fingerprints">): boolean => Boolean(fingerprints?.length);

/** What the list calls a game: the short name, which fits beside its mode. */
export const gameName = (game: ListedGame): string => labelsOf(game).short;

const text = (pick: (server: Server) => string) => (a: Server, b: Server) => pick(a).localeCompare(pick(b));
const COMPARE: Record<SortKey, (a: Server, b: Server, favourites: Favourites) => number> = {
  favourite: (a, b, favourites) => Number(favourites.has(a.address)) - Number(favourites.has(b.address)),
  name: text(({ name }) => name),
  game: (a, b) => GAME_ORDER.indexOf(a.game) - GAME_ORDER.indexOf(b.game),
  mode: text(modeName),
  map: text(({ map }) => map),
  country: text(countryName),
  // People, not bots: a server full of bots isn't a busy one.
  players: (a, b) => people(a) - people(b) || a.players - b.players,
};

/** The servers that match, in the view's order. Ties go to the most people, then by name. */
export function shown(servers: readonly Server[], view: View, favourites: Favourites): Server[] {
  const words = view.query.toLowerCase().split(/\s+/).filter(Boolean);
  const sign = view.dir === "ascending" ? 1 : -1;
  return servers
    .filter((server) => {
      if (view.game && server.game !== view.game) return false;
      if (view.mode && modeName(server) !== view.mode) return false;
      if (view.country && server.country !== view.country) return false;
      if (view.favourites && !favourites.has(server.address)) return false;
      const about = [server.name, server.map, labelsOf(server.game).name, modeName(server), countryName(server)];
      const all = about.join(" ").toLowerCase();
      return words.every((word) => all.includes(word));
    })
    .sort((a, b) => {
      // Unknown countries after the known ones, whichever way the names run.
      if (view.by === "country" && !countryName(a) !== !countryName(b)) return countryName(a) ? -1 : 1;
      return (
        sign * COMPARE[view.by](a, b, favourites) ||
        COMPARE.players(b, a, favourites) ||
        a.name.localeCompare(b.name) ||
        a.address.localeCompare(b.address)
      );
    });
}

/** The direction a column starts in: the most players and the favourites first, names from A. */
const firstDirection = (by: SortKey): Direction =>
  by === "players" || by === "favourite" ? "descending" : "ascending";

export const turned = (view: View): View => ({
  ...view,
  dir: view.dir === "ascending" ? "descending" : "ascending",
});

/** A click on a column: the other direction on the current one, or that column's own first. */
export const sortedBy = (view: View, by: SortKey): View =>
  view.by === by ? turned(view) : { ...view, by, dir: firstDirection(by) };

/** One game's servers, or every game's. Another game's modes don't apply, so a chosen mode it lacks is dropped. */
export function ofGame(view: View, game: View["game"]): View {
  const keeps = !game || MODE_TILES.some((tile) => tile.game === game && tile.name === view.mode);
  return { ...view, game, mode: keeps ? view.mode : "" };
}

export type Choice = { value: string; label: string };
const choices = (all: readonly Choice[], chosen: Choice | undefined): Choice[] =>
  [...new Map([...all, ...(chosen ? [chosen] : [])].map((choice) => [choice.value, choice])).values()].sort((a, b) =>
    a.label.localeCompare(b.label),
  );

/** The modes the chosen game's servers play, and the chosen one even after its last server left. */
export function modeChoices(servers: readonly Server[], { game, mode }: View): Choice[] {
  const own = servers.filter((server) => !game || server.game === game).map(modeName);
  return choices(
    own.map((name) => ({ value: name, label: name })),
    mode ? { value: mode, label: mode } : undefined,
  );
}

/** The countries the servers are in, and the chosen one. */
export function countryChoices(servers: readonly Server[], { country }: View): Choice[] {
  const label = (code: string) => countryName({ country: code });
  const known = servers.flatMap(({ country: code }) =>
    code && label(code) ? [{ value: code, label: label(code) }] : [],
  );
  return choices(known, country ? { value: country, label: label(country) } : undefined);
}
