// frag16.com's list as HTML (design/frag16-servers.html, C). The Worker writes it into the page before it is sent, and
// the browser draws its own from the same text. One row serves the table, the cards and the phone: only the styles
// differ, so choosing cards moves nothing. Names come from whoever hosts a server; `markup` escapes them.
import type { ListedGame } from "@nostalgia/protocol";
import { FROM, LIST_SITE } from "@nostalgia/protocol/gameSites";
import { WEBSITE } from "@nostalgia/protocol/website";
import { MARKS } from "@nostalgia/theme/src/gameMarks";
import { hostingCountry } from "@nostalgia/site/src/lib/country";
import { artOf } from "@nostalgia/site/src/lib/games";
import { type Html, markup } from "@nostalgia/site/src/lib/html";
import { LOCK } from "@nostalgia/site/src/lib/rows";
import { count, isFull, people, totals } from "@nostalgia/site/src/lib/servers";
import { webLink } from "@nostalgia/site/src/lib/site";
import { countryName, modeName, type Server } from "../view";
import { mapPicture } from "./maps";
import { type Choice, type Favourites, gameName, inBrowser, type SortKey, type View } from "./view";

export const COLUMNS: readonly { key: SortKey; label: string; className: string }[] = [
  { key: "favourite", label: "Favourite", className: "star" },
  { key: "name", label: "Server", className: "name" },
  { key: "game", label: "Game", className: "game" },
  { key: "mode", label: "Mode", className: "mode" },
  { key: "map", label: "Map", className: "map" },
  { key: "country", label: "Country", className: "country" },
  { key: "players", label: "Players", className: "players" },
];

/** The main site's play page for a server, told that the player comes from here. */
export const playUrl = ({ address, game }: Pick<Server, "address" | "game">): string =>
  `${WEBSITE}${webLink(address, game)}&${FROM}=${LIST_SITE.id}`;

export const STAR: Html = markup`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800z"></path></svg>`;

/** A game's mark, by the symbol that the page holds once (components/frag16/Marks.astro). */
const mark = (game: ListedGame): Html =>
  markup`<svg class="mark" viewBox="${MARKS[game].box}" aria-hidden="true"><use href="#mark-${game}"></use></svg>`;

const flag = (server: Server): Html | false => {
  const country = hostingCountry(server.country);
  return (
    country !== null && markup`<img class="flag" src="${country.src}" alt="" width="21" height="15" loading="lazy">`
  );
};

/** What a map without a picture shows in its place: a folded map. */
const NO_PICTURE: Html = markup`<span class="shot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"></path></svg></span>`;

/** The map as it looks from above, and its name. The name says it all to who can't see the picture. */
function mapCell({ game, map }: Server): Html {
  const src = mapPicture(game, map, ".small");
  const shot = src ? markup`<img class="shot" src="${src}" alt="" width="96" height="60" loading="lazy">` : NO_PICTURE;
  return markup`${shot}<span>${map}</span>`;
}

/** "10 of 22" and "2 bots": the people, who the list is sorted by, apart from the bots. */
function players(server: Server): Html {
  const here = people(server);
  const bots = server.players - here;
  const share = server.slots > 0 ? Math.round(Math.min(1, here / server.slots) * 100) : 0;
  return markup`<b>${here}</b> <small>of ${server.slots}${bots > 0 && `, ${count(bots, "bot")}`}</small><span class="bar" aria-hidden="true"><i style="width:${share}%"></i></span>`;
}

function action(server: Server): Html {
  const on = markup`<span class="sr-only"> on ${server.name}${server.locked && ", which asks for a password"}</span>`;
  if (!inBrowser(server))
    return markup`<button type="button" class="go plain" data-copy="${server.address}" title="This server has no browser play">Copy address</button>`;
  if (isFull(server)) return markup`<span class="go plain">Full</span>`;
  return markup`<a class="go" href="${playUrl(server)}" rel="nofollow">Play${on}</a>`;
}

const starred = (server: Server, favourites: Favourites): string => String(favourites.has(server.address));

function row(server: Server, favourites: Favourites): Html {
  const game = gameName(server.game);
  const mode = modeName(server);
  const cell = (className: string, content: Html | string) =>
    markup`<td role="cell" class="${className}">${content}</td>`;
  // A card shows the map, or the mode's picture where the map has none.
  const picture = mapPicture(server.game, server.map, "") ?? `/art/${artOf(server)}.card.webp`;
  return markup`<tr role="row" data-address="${server.address}" data-game="${server.game}" style="--pic:url(${picture})">${[
    cell(
      "star",
      markup`<button type="button" data-star aria-pressed="${starred(server, favourites)}">${STAR}<span class="sr-only">Favourite ${server.name}</span></button>`,
    ),
    cell(
      "name",
      markup`${mark(server.game)}<strong>${server.name}</strong>${server.locked && markup`<span class="lock" title="Asks for a password">${LOCK}</span>`}`,
    ),
    cell("game", game),
    cell("mode", mode),
    cell("map", mapCell(server)),
    cell("country", markup`${flag(server)}<span>${countryName(server) || "Unknown"}</span>`),
    cell("players", players(server)),
    cell("play", action(server)),
  ]}</tr>`;
}

export const rows = (list: readonly Server[], favourites: Favourites): Html =>
  markup`${list.map((server) => row(server, favourites))}`;

/** "10 playing on 3 servers", across every game. */
export function nowText(servers: readonly Server[]): Html {
  const online = totals(servers);
  return markup`<b>${online.people}</b> playing on <b>${online.servers}</b> ${online.servers === 1 ? "server" : "servers"}`;
}

/** How many servers a game has; "" for all. */
export const gameCount = (servers: readonly Server[], game: string): string =>
  String(servers.filter((server) => !game || server.game === game).length);

export const options = (label: string, choices: readonly Choice[], chosen: string): Html =>
  markup`<option value="">${label}</option>${choices.map(({ value, label: name }) => markup`<option value="${value}"${value === chosen && markup` selected`}>${name}</option>`)}`;

/** What stands in for the list while it shows no server; empty otherwise. */
export function note(
  servers: readonly Server[],
  list: readonly Server[],
  view: Pick<View, "favourites">,
  favourites: Favourites,
): Html {
  const say = (title: string, text: string, clear = true) =>
    markup`<h2>${title}</h2><p>${text}</p>${clear && markup`<button type="button" data-clear>Show every server</button>`}`;
  if (list.length > 0) return markup``;
  if (servers.length === 0)
    return say("No servers online right now", "A server shows up here the minute someone starts one.", false);
  if (view.favourites && favourites.size === 0)
    return say(
      "No favourites saved",
      "Press the star beside a server to keep it here. Favourites stay in this browser.",
    );
  if (view.favourites && !servers.some(({ address }) => favourites.has(address)))
    return say("No favourite is online right now", "They show up here again as soon as they are.");
  return say("Nothing matches", "No server has all of that right now.");
}
