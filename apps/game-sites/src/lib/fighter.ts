// The list of OpenArena's site as HTML, and the fighter beside it (design/openarena-site.html, 1). As rows.ts does for the
// other sites: the Worker writes it into the page, and the browser draws from the same text. Every mode has a character of
// the game's for its own, the one it has among the chat's emoticons, and a colour (styles/fighter/_looks.scss).
import type { GameSite } from "@nostalgia/protocol/gameSites";
import { OPENARENA_MODES } from "@nostalgia/protocol/modes";
import { mapTitle } from "@nostalgia/protocol/openArenaMaps";
import { type Html, markup } from "@nostalgia/site/src/lib/html";
import { LOCK } from "@nostalgia/site/src/lib/rows";
import { isFull } from "@nostalgia/site/src/lib/servers";
import { characterOf } from "../../../web/lib/openarena/characters";
import type { Drawing } from "./drawing";
import { joinWords, MENU, placesText, playUrl } from "./rows";
import { countryName, modeName, type Server, type View } from "./view";

type Mode = (typeof OPENARENA_MODES)[number];

/** The character of each mode, by the name of its picture. */
export const FIGHTERS: Record<Mode, string> = {
  oaffa: "penguin",
  oaduel: "liz",
  oatdm: "gargoyle",
  oactf: "merman",
  oaelim: "assassin",
};
const isMode = (mode: string): mode is Mode => Object.hasOwn(FIGHTERS, mode);

/** The mode whose fighter and colour the page shows: the one the list is narrowed to, or the chosen server's. */
export const lookOf = (mode: View["mode"], chosen: Pick<Server, "mode"> | undefined): Mode =>
  [mode, chosen?.mode ?? ""].find(isMode) ?? "oaffa";

/** Where the site keeps the characters' pictures (pages/fighters). */
export const figureOf = (mode: Mode): string => `/fighters/${FIGHTERS[mode]}.webp`;

/** The column of the mode's fighter in the sheet of faces, as a face's own style. */
export const faceAt = (mode: Mode): string => `--face:${characterOf(FIGHTERS[mode]).face}`;

function row(site: GameSite, server: Server, chosen: boolean): Html {
  const full = isFull(server);
  // Enter and a screen reader join from the row. Everyone else has the large button under the list.
  const play =
    !full &&
    markup`<a class="sr-only" href="${playUrl(site, server)}" rel="nofollow" tabindex="-1">${joinWords(site, server)} on ${server.name}</a>`;
  return markup`<tr data-address="${server.address}" tabindex="${chosen ? 0 : -1}" aria-selected="${chosen ? "true" : "false"}"${full && markup` class="full"`}><td class="name">${server.locked && markup`${LOCK}<span class="sr-only">Has a password: </span>`}${server.name}${play}</td><td class="mode">${modeName(server)}</td><td class="map">${mapTitle(server.map)}</td><td class="country">${countryName(server)}</td><td class="players">${placesText(server)}</td></tr>`;
}

/** The strip under the list: the chosen server with its mode's fighter, and the button that joins it. */
function bar(site: GameSite, server: Server | undefined): Html {
  if (!server) return markup``;
  const go = isFull(server)
    ? markup`<span class="go is-full">Full</span>`
    : markup`<a class="go${server.locked && " ask"}" href="${playUrl(site, server)}" rel="nofollow">${joinWords(site, server)}<span class="sr-only"> on ${server.name}</span></a>`;
  return markup`<i class="face" style="${faceAt(lookOf("all", server))}"></i><span class="chosen"><b>${server.name}</b><span>${modeName(server)} on ${mapTitle(server.map)}, ${placesText(server)}</span></span><button type="button" class="plain" data-copy="${server.address}">Copy address</button>${go}`;
}

export const FIGHTER: Drawing = {
  rows: (site, list, chosen) => markup`${list.map((server) => row(site, server, server === chosen))}`,
  tabs: MENU.tabs,
  narrows: "mode",
  bar: (site, _servers, chosen) => bar(site, chosen),
};
