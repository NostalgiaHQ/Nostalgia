// The list of Enemy Territory's site as HTML: a field radio's scale, keys and meter (design/enemy-territory-site/radio.html).
// As rows.ts does for the other sites: the Worker writes it into the page, and the browser draws from the same text.
import type { GameSite } from "@nostalgia/protocol/gameSites";
import { type Html, markup } from "@nostalgia/site/src/lib/html";
import { isFull } from "@nostalgia/site/src/lib/servers";
import type { Drawing } from "./drawing";
import { ET_MAP_IDS, mapName } from "./etMaps";
import { COLUMNS, joinWords, placesText, playUrl } from "./rows";
import { digits, fullnessOf, share } from "./scale";
import { countryName, type Server, type SortKey, type View } from "./view";

/** The game has one mode, so its list says nothing of it. */
export const RADIO_COLUMNS = COLUMNS.filter(({ key }) => key !== "mode");

/** What the sorted column's head says of its order. */
export const SORT_WORDS: Record<SortKey, Record<View["dir"], string>> = {
  name: { ascending: "A to Z", descending: "Z to A" },
  mode: { ascending: "", descending: "" },
  map: { ascending: "A to Z", descending: "Z to A" },
  country: { ascending: "A to Z", descending: "Z to A" },
  players: { ascending: "fewest first", descending: "most first" },
};

const LOCK = markup`<svg class="lock" viewBox="0 0 12 14" role="img" aria-label="Has a password"><path fill="currentColor" d="M2 6V4.2a4 4 0 0 1 8 0V6h.5c.8 0 1.5.7 1.5 1.5v5c0 .8-.7 1.5-1.5 1.5h-9A1.5 1.5 0 0 1 0 12.5v-5C0 6.7.7 6 1.5 6zm1.9 0h4.2V4.2a2.1 2.1 0 0 0-4.2 0z"/></svg>`;

function row(site: GameSite, server: Server, chosen: boolean): Html {
  const full = isFull(server);
  const play = full
    ? markup`Full`
    : markup`<a class="row-play${server.locked && " ask"}" href="${playUrl(site, server)}" rel="nofollow" tabindex="-1">${server.locked ? "Password" : site.play}<span class="sr-only"> on ${server.name}</span></a>`;
  return markup`<tr data-address="${server.address}" tabindex="${chosen ? 0 : -1}" aria-selected="${chosen ? "true" : "false"}"${full && markup` class="full"`}><td class="name">${server.name}${server.locked && LOCK}</td><td class="map">${mapName(server.map)}</td><td class="country">${countryName(server)}</td><td class="players">${placesText(server)}<span class="level" style="--v:${Math.round(fullnessOf(server) * 100)}%"></span></td><td class="play">${play}</td></tr>`;
}

const radioRows = (site: GameSite, list: readonly Server[], chosen: Server | undefined): Html =>
  markup`${list.map((server) => row(site, server, server === chosen))}`;

export const onMap = (servers: readonly Server[], map: string): number =>
  servers.filter((server) => !map || server.map === map).length;

/** A key for each map, all of them always there: the game has six. */
const keys = (servers: readonly Server[], map: View["map"]): Html =>
  markup`${["", ...ET_MAP_IDS].map((id) => markup`<button type="button" data-map="${id}" aria-pressed="${id === map ? "true" : "false"}">${id ? mapName(id) : "All"}<small>${onMap(servers, id)}</small></button>`)}`;

/** The scale's stations, one for each server of the list. Their names show once the browser knows which have room. */
export const stations = (list: readonly Server[]): Html =>
  markup`${list.map((server, index) => markup`<i class="st" data-st="${server.address}" style="--at:${share(index, list.length).toFixed(4)};--full:${fullnessOf(server).toFixed(2)}"><u></u><b>${server.name}</b></i>`)}`;

/** Where the needle stands, as the scale's own style. */
export const needleAt = (list: readonly Server[], chosen: Server | undefined): string =>
  `--at:${(chosen ? share(list.indexOf(chosen), list.length) : 0).toFixed(4)}`;

/** A counter: digits on drums behind a slot. The number is read from the words beside it. */
export const drums = (n: number): Html =>
  markup`${digits(n).map((digit) => markup`<span><b style="--n:${digit}">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</b></span>`)}`;

const ARC = 46;
/** The meter's hand in degrees: how many of the places are taken. */
export const handAt = (server: Server): number => Math.round((-ARC + 2 * ARC * fullnessOf(server)) * 10) / 10;

/** A needle on an arc: how many of the places are taken. */
function meter(server: Server): Html {
  const { slots } = server;
  const spot = (degrees: number, radius: number): [string, string] => {
    const angle = (degrees * Math.PI) / 180;
    return [(70 + radius * Math.sin(angle)).toFixed(1), (84 - radius * Math.cos(angle)).toFixed(1)];
  };
  const point = (degrees: number, radius: number): string => spot(degrees, radius).join(" ");
  const at = (n: number): number => -ARC + 2 * ARC * (n / Math.max(1, slots));
  const marks = Array.from({ length: Math.floor(slots / 2) + 1 }, (_, index) => index * 2).map((n) => {
    const long = n % 4 === 0;
    return markup`<path d="M${point(at(n), 52)}L${point(at(n), long ? 59 : 56)}" stroke-width="${long ? 1.8 : 1.2}"/>`;
  });
  const numbers = [...new Set([0, Math.round(slots / 2), slots])].map((n) => {
    const [x, y] = spot(at(n), 64);
    return markup`<text x="${x}" y="${(Number(y) + 3).toFixed(1)}">${n}</text>`;
  });
  return markup`<svg class="meter" viewBox="0 0 140 82" role="img" aria-label="${placesText(server)} places taken"><rect x=".5" y=".5" width="139" height="81" rx="8" fill="url(#brass)" stroke="#050707"/><rect x="4.5" y="4.5" width="131" height="73" rx="5" fill="url(#face)" stroke="#2a1602"/><g stroke="#28190a" fill="none"><path d="M${point(-ARC, 52)}A52 52 0 0 1 ${point(ARC, 52)}" stroke-width="1.5"/>${marks}</g><path d="M${point(ARC * 0.72, 47)}A47 47 0 0 1 ${point(ARC, 47)}" stroke="#b9200f" stroke-width="3" fill="none"/><g class="numbers">${numbers}<text x="70" y="54">taken</text></g><path class="hand" style="--to:${handAt(server)}deg" d="M70 64V28" stroke="#1a1006" stroke-width="2.2"/><path d="M4.5 72.5C30 66 50 62 70 62s40 4 65.5 10.5V73a5 5 0 0 1-5 5h-121a5 5 0 0 1-5-5z" fill="#15191a"/><circle cx="70" cy="71" r="3.6" fill="url(#ball)" stroke="#000" stroke-width=".8"/><path d="M5 8c40-4 92-4 130 0v14C92 14 40 14 5 24z" fill="#fff" opacity=".13"/></svg>`;
}

/** The strip under the list: the chosen server, how full it is, and the button that joins it. */
function radioBar(site: GameSite, server: Server | undefined): Html {
  if (!server) return markup``;
  const country = countryName(server);
  const go = isFull(server)
    ? markup`<span class="go is-full">Full</span>`
    : markup`<a class="go${server.locked && " ask"}" href="${playUrl(site, server)}" rel="nofollow">${joinWords(site, server)}<span class="sr-only"> on ${server.name}</span></a>`;
  return markup`${meter(server)}<span class="chosen"><b>${server.name}</b><span>${mapName(server.map)}, ${placesText(server)}${country && markup`<i>, ${country}</i>`}</span></span><button type="button" class="plate copy" data-copy="${server.address}">Copy address</button>${go}`;
}

export const RADIO: Drawing = {
  rows: radioRows,
  tabs: (_site, servers, { map }) => keys(servers, map),
  narrows: "map",
  bar: (site, _servers, chosen) => radioBar(site, chosen),
};
