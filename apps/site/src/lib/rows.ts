// The server list's rows as HTML. The site's Worker writes them into the pages it serves (apps/registry/src/pages.ts),
// so the servers are there before any script runs and for search engines, and the browser draws its own from the same
// text. Their styles have plain names (styles/_rows.scss), because the Worker can't know a CSS Module's.
import type { ListedGameServer } from "@nostalgia/protocol";
import { mapPicture } from "@nostalgia/protocol/maps";
import { hostingCountry } from "./country";
import { artOf, thumbSrc } from "./games";
import { type Html, markup } from "./html";
import { nameTile, PICTURES, THUMB } from "./maps";
import {
  count,
  fill,
  gameOfMode,
  GAMES,
  isFull,
  MODES,
  type ModeFilter,
  modeText,
  playersText,
  visible,
} from "./servers";
import { webLink } from "./site";

type Server = ListedGameServer;

const ALL = { query: "", hideEmpty: false, hideFull: false, mode: "all" } as const;
/** A server that browsers can join: it sent its certificate's fingerprint. */
const inBrowser = (server: Server): boolean => Boolean(server.fingerprints?.length);

/** The map's name on a tile coloured by its type, for a map without a picture or one that didn't load. */
export function mapTile({ map, game }: Pick<Server, "map" | "game">): Html {
  // Counter-Strike's prefixes say the map's type. Another game's names have none, and take the game's colour.
  const { kind, tag, name } = game === "cs16" ? nameTile(map) : { kind: game, tag: "", name: map };
  const type = tag && markup`<small>${tag}</small>`;
  return markup`<span class="srv-thumb srv-tile" data-kind="${kind}" style="--chars: ${name.length}" aria-hidden="true">${type}<b>${name}</b></span>`;
}

function mapThumb(server: Server): Html {
  const picture = server.game === "cs16" ? mapPicture(server.map, "thumb", PICTURES) : undefined;
  if (!picture) return mapTile(server);
  return markup`<img class="srv-thumb" src="${picture.src}" alt="" width="${THUMB.width}" height="${THUMB.height}" loading="lazy" decoding="async">`;
}

function flag(code: string | null): Html {
  const country = hostingCountry(code);
  return country
    ? markup`<img src="${country.src}" alt="Hosted in ${country.name}" width="32" height="24" loading="lazy">`
    : markup`<svg aria-hidden="true"><use href="#country-unknown"></use></svg>`;
}

/** A lock, for a server with a password. Drawn here, as the pages these rows go in don't all have the same symbols. */
export const LOCK: Html = markup`<svg class="srv-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"></rect><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"></path></svg>`;

/** What the button to a server says: one with a password asks for it first. */
export const playWords = ({ locked }: Pick<Server, "locked">): Html =>
  locked ? markup`${LOCK}Enter password` : markup`Play`;

function playLink(server: Server, className: string): Html {
  return markup`<a class="${className}" href="${webLink(server.address, server.game)}" rel="nofollow">${playWords(server)}<span class="sr-only"> on ${server.name}</span></a>`;
}

/**
 * A row of the Servers page. `data-slot` marks what the page's script replaces: the flag with its tooltip, and the Play
 * link with the menu.
 */
export function serverRow(server: Server): Html {
  const mode = markup`<span class="srv-mode"><svg aria-hidden="true"><use href="#mode-${server.mode}"></use></svg>${modeText(server)}${server.locked && markup`<span class="srv-locked">${LOCK}Password</span>`}</span>`;
  const country = markup`<span class="srv-country" data-slot="country">${flag(server.country)}</span>`;
  const bar = markup`<span class="srv-bar" aria-hidden="true"><i style="width: ${fill(server)}%"></i></span>`;
  const play =
    inBrowser(server) &&
    playLink(server, server.locked ? "button small srv-button" : "button primary small srv-button");
  const cells = [
    markup`<td class="srv-name"><span class="srv-identity">${country}<strong>${server.name}</strong>${mode}</span></td>`,
    markup`<td class="srv-map"><span>${mapThumb(server)}<span>${server.map}</span></span></td>`,
    markup`<td class="srv-address"><span data-slot="address"><code>${server.address}</code></span><span class="srv-version">Version ${server.version}</span></td>`,
    markup`<td class="srv-players"><span>${playersText(server)}${bar}</span></td>`,
    markup`<td class="srv-play" data-slot="play">${play}</td>`,
  ];
  return markup`<tr class="${isFull(server) ? "srv srv-full" : "srv"}">${cells}</tr>`;
}

/** The servers of `mode`, the fullest first: what the Servers page shows before anyone sorts or filters it. */
export const inOrder = (servers: readonly Server[], mode: ModeFilter = "all"): Server[] =>
  visible(servers, { ...ALL, mode });

/** What a "playing now" panel lists: every server, one game's, or one mode's (`data-playing`). */
export type Playing = "all" | keyof typeof GAMES | ModeFilter;
export const isPlaying = (value: string | null): value is Playing =>
  value !== null && (value === "all" || Object.hasOwn(GAMES, value) || Object.hasOwn(MODES, value));

/** A whole game's servers, whatever their modes. */
export const isGame = (playing: Playing): playing is keyof typeof GAMES => Object.hasOwn(GAMES, playing);

/** The page that says how to host what a panel lists: its game's guide, or the general one for every game's servers. */
export function guideTo(playing: Playing): string {
  const game = isGame(playing) ? playing : gameOfMode(playing);
  return game ? GAMES[game].guide : "/host/";
}

function chosen(servers: readonly Server[], playing: Playing): { list: Server[]; name: string; more: string } {
  if (playing === "all") return { list: inOrder(servers), name: "", more: "/servers/" };
  if (isGame(playing)) {
    const { name, anchor } = GAMES[playing];
    return { list: inOrder(servers.filter(({ game }) => game === playing)), name, more: `/servers/#${anchor}` };
  }
  return {
    list: inOrder(servers, playing),
    name: MODES[playing as Exclude<ModeFilter, "all">],
    more: `/servers/?mode=${playing}`,
  };
}

/** How many servers a panel shows before "All servers". */
export const PANEL_ROWS = 5;

function playingRow(server: Server, label: string, more: string): Html {
  const action = inBrowser(server)
    ? playLink(server, "now-play")
    : markup`<a class="now-play" href="${more}">Details<span class="sr-only"> of ${server.name}</span></a>`;
  const text = markup`<span><b>${server.name}</b><small>${label} · ${playersText(server)}${server.locked && " · Password"}</small></span>`;
  return markup`<li class="now-row"><img src="${thumbSrc(artOf(server))}" alt="" width="44" height="44" loading="lazy">${text}${action}</li>`;
}

/** The panel's rows: its fullest servers, or a line that says there are none. */
export function playingRows(servers: readonly Server[], playing: Playing): Html {
  const { list, name, more } = chosen(servers, playing);
  if (list.length === 0) {
    const none = `No ${name && `${name} `}servers online right now.`;
    return markup`<li class="now-none">${none} <a href="/host/">Host one</a>, and it shows up here.</li>`;
  }
  const mixed = playing === "all" || isGame(playing);
  const rows = list
    .slice(0, PANEL_ROWS)
    .map((server) => playingRow(server, mixed ? `${MODES[server.mode]} · ${server.map}` : server.map, more));
  const rest = list.length - PANEL_ROWS;
  return markup`${rows}${rest > 0 && markup`<li class="now-none"><a href="${more}">${count(rest, "more server")}</a></li>`}`;
}

/** "68 players on 14 servers", over the servers a panel is about. */
export function playingCount(servers: readonly Server[], playing: Playing): string {
  const { list } = chosen(servers, playing);
  const people = list.reduce((sum, server) => sum + Math.max(0, server.players - server.bots), 0);
  return `${count(people, "player")} on ${count(list.length, "server")}`;
}
