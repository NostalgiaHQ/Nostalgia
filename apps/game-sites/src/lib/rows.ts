// The list as HTML. The Worker writes it into the page before it is sent, and the browser draws its own from the same
// text. Names come from whoever hosts a server; `markup` escapes them. Plain class names: the Worker can't know a CSS
// Module's.
import { FROM, type GameSite } from "@nostalgia/protocol/gameSites";
import { mapPicture } from "@nostalgia/protocol/maps";
import { WEBSITE } from "@nostalgia/protocol/website";
import { artOf } from "@nostalgia/site/src/lib/games";
import { type Html, markup } from "@nostalgia/site/src/lib/html";
import { LOCK } from "@nostalgia/site/src/lib/rows";
import { count, isFull, people, playersText, totals } from "@nostalgia/site/src/lib/servers";
import { webLink } from "@nostalgia/site/src/lib/site";
import type { Drawing } from "./drawing";
import { countryName, modeName, modesOf, type Server, type SortKey, type View } from "./view";

/** The main site's play page for a server, told which site the player comes from. */
export const playUrl = (site: GameSite, server: Pick<Server, "address">): string =>
  `${WEBSITE}${webLink(server.address, site.game)}&${FROM}=${site.id}`;

/** "18 of 22", or "3 + 2 bots of 22". */
export const placesText = (server: Server): string => playersText(server).replace(" / ", " of ");

/** What the window holds: nothing, one server (which needs no tabs or search), or a list. */
export type Fullness = "none" | "one" | "list";
export const fullness = (servers: readonly Server[]): Fullness =>
  servers.length === 0 ? "none" : servers.length === 1 ? "one" : "list";

export const COLUMNS: readonly { key: SortKey; label: string; className: string }[] = [
  { key: "name", label: "Server", className: "name" },
  { key: "mode", label: "Mode", className: "mode" },
  { key: "map", label: "Map", className: "map" },
  { key: "country", label: "Country", className: "country" },
  { key: "players", label: "Players", className: "players" },
];

/** What joins a server: the site's own word, or for one with a password that it asks for it. */
export const joinWords = (site: GameSite, { locked }: Server): string => (locked ? "Enter password" : site.play);

function row(site: GameSite, server: Server, chosen: boolean): Html {
  const full = isFull(server);
  const play = full
    ? markup`<span class="full-note">Full</span>`
    : markup`<a class="row-play" href="${playUrl(site, server)}" rel="nofollow" tabindex="-1">${joinWords(site, server)}<span class="sr-only"> on ${server.name}</span></a>`;
  return markup`<tr data-address="${server.address}" tabindex="${chosen ? 0 : -1}" aria-selected="${chosen ? "true" : "false"}"${full && markup` class="full"`}><td class="name">${server.locked && LOCK}${server.name}</td><td class="mode">${modeName(server)}${server.locked && markup`<span class="locked">Password</span>`}</td><td class="map">${server.map}</td><td class="country">${countryName(server)}</td><td class="players">${placesText(server)}</td><td class="play">${play}</td></tr>`;
}

export const rows = (site: GameSite, list: readonly Server[], chosen: Server | undefined): Html =>
  markup`${list.map((server) => row(site, server, server === chosen))}`;

/** The modes that have servers, with how many. */
export function tabs(site: GameSite, servers: readonly Server[], mode: View["mode"]): Html {
  const tab = (id: string, name: string, n: number) =>
    markup`<button type="button" data-mode="${id}" aria-pressed="${id === mode ? "true" : "false"}">${name}<small>${n}</small></button>`;
  const own = modesOf(site)
    .map((tile) => ({ ...tile, n: servers.filter((server) => server.mode === tile.mode).length }))
    .filter(({ n, mode: id }) => n > 0 || id === mode);
  return markup`${tab("all", "All", servers.length)}${own.map((tile) => tab(tile.mode, tile.name, tile.n))}`;
}

const picture = (server: Server): string =>
  (server.game === "cs16" ? mapPicture(server.map, "thumb", "/maps")?.src : undefined) ??
  `/art/${artOf(server)}.small.webp`;

/** The strip under the list: the chosen server and the button that joins it. */
export function bar(site: GameSite, servers: readonly Server[], server: Server | undefined): Html {
  if (!server) return markup``;
  const online = totals(servers);
  const lead =
    site.id === "halflife"
      ? markup`<span class="hud"><span>${String(online.people).padStart(3, "0")}<small>playing</small></span><span>${online.servers}<small>${online.servers === 1 ? "server" : "servers"}</small></span></span>`
      : markup`<img src="${picture(server)}" alt="" width="96" height="58">`;
  const go = isFull(server)
    ? markup`<span class="go is-full">Full</span>`
    : markup`<a class="go" href="${playUrl(site, server)}" rel="nofollow">${joinWords(site, server)}<span class="sr-only"> on ${server.name}</span></a>`;
  return markup`${lead}<span class="chosen"><b>${server.name}</b><span>${modeName(server)} on ${server.map}, ${placesText(server)}</span></span><button type="button" class="plain" data-copy="${server.address}">Copy address</button>${go}`;
}

/** "14 servers, 68 playing", or how many of them match. */
export function countText(servers: readonly Server[], list: readonly Server[]): string {
  if (list.length < servers.length) return `${list.length} of ${count(servers.length, "server")}`;
  return `${count(servers.length, "server")}, ${servers.reduce((sum, server) => sum + people(server), 0)} playing`;
}

/** "3 servers" on a card. */
export const serverCount = (n: number): string => (n === 0 ? "No servers now" : count(n, "server"));
export const modeCount = (servers: readonly Server[], mode: string): string =>
  serverCount(servers.filter((server) => server.mode === mode).length);

/** The list as the games' own menus have it: tabs for the modes, and the mode's picture beside the chosen server. */
export const MENU: Drawing = {
  rows,
  tabs: (site, servers, { mode }) => tabs(site, servers, mode),
  narrows: "mode",
  bar,
};
