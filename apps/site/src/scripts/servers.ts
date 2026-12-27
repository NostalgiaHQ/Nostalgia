// The servers page: loads the list, renders each game's block with the rows the filters let through in the chosen order,
// folds the blocks, keeps the mode and the sort in the address, copies addresses, opens each server's Play menu, and refreshes while the page is visible.
// Every server field is host-supplied text, so rows are built with textContent only.
import type { GameServerList, ListedGame, ListedGameServer } from "@nostalgia/protocol";
import { mapPicture } from "@nostalgia/protocol/maps";
import { nameTile, PICTURES, THUMB } from "../lib/maps";
import {
  ago,
  type Block,
  blocks,
  count,
  fill,
  type Filters,
  GAME_ORDER,
  GAMES,
  gameOfMode,
  isFull,
  isModeFilter,
  isSortKey,
  type ModeFilter,
  modeChoices,
  modeText,
  MODES,
  playersText,
  readView,
  SORTS,
  toggleSort,
  totals,
  type View,
  viewQuery,
} from "../lib/servers";
import { CLIENT_DOWNLOADS, clientLink, webLink } from "../lib/site";
import css from "../styles/servers.module.scss";
import { fetchServers } from "./api";
import { countryFlags } from "./country";
import { showLive, showLiveError } from "./live";

/** The list is cached for 30 seconds and checked every 3 minutes; a minute between loads is plenty. */
const REFRESH = 60_000;
const SVG = "http://www.w3.org/2000/svg";

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function copyButton(address: string): HTMLButtonElement {
  const button = element("button", "button small", "Copy");
  button.type = "button";
  button.setAttribute("aria-label", `Copy ${address}`);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(address);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select it";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
  return button;
}

/** One of the page's symbols (components/ModeIcons.astro, components/PlayIcons.astro), by its id. */
function symbol(id: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", `#${id}`);
  svg.append(use);
  return svg;
}

let menus = 0;

/** The menu's items a key moves between: the client's link and the download line's. */
function moveFocus(menu: HTMLElement, event: KeyboardEvent): void {
  const items = [...menu.querySelectorAll<HTMLAnchorElement>("a[href]")];
  const at = items.indexOf(document.activeElement as HTMLAnchorElement);
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (step === undefined || items.length === 0) return;
  event.preventDefault();
  items[(at + step + items.length) % items.length]!.focus();
}

/**
 * Play ▾ and its menu (design/site-play-downloads.html, 1A): Play on web, the play page in this tab, and Play on downloaded client, the server's nostalgia:// link, which opens it in Nostalgia's game client.
 * The menu is a popover, so the table's scroller never clips it: it opens under the button, its right edge on the
 * button's, or above when there's no room below.
 */
function playCell(server: ListedGameServer, onClosed: () => void): HTMLTableCellElement {
  const cell = element("td", css.play);
  // The game client plays Counter-Strike only, so another game has one way in, if any, and needs no menu.
  if (server.game !== "cs16") {
    if (!server.fingerprints?.length) return cell;
    const play = element("a", `button primary small ${css.playButton}`);
    play.href = webLink(server.address, server.game);
    play.setAttribute("aria-label", `Play on ${server.name}`);
    play.append(symbol("play-go"), "Play");
    cell.append(play);
    return cell;
  }
  const menu = element("div", css.menu);
  menu.id = `play-menu-${++menus}`;
  menu.popover = "auto";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", `Play on ${server.name}`);

  const button = element("button", `button primary small ${css.playButton}`);
  button.type = "button";
  button.popoverTargetElement = menu;
  button.setAttribute("aria-haspopup", "menu");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-label", `Play on ${server.name}`);
  button.append(symbol("play-go"), "Play", element("span", css.caret, "▾"));

  const web = element("a", css.item);
  web.href = webLink(server.address);
  web.setAttribute("role", "menuitem");
  web.append(symbol("play-web"), element("span", undefined, "Play on web"));
  web.addEventListener("click", () => menu.hidePopover());

  const client = element("a", css.item);
  client.href = clientLink(server.address);
  client.setAttribute("role", "menuitem");
  client.append(symbol("play-client"), element("span", undefined, "Play on downloaded client"));
  client.addEventListener("click", () => menu.hidePopover());

  const rule = element("div", css.rule);
  rule.setAttribute("role", "separator");
  const foot = element("p", css.foot, "No client yet? ");
  const get = element("a", undefined, "Download Nostalgia ▸");
  get.href = CLIENT_DOWNLOADS;
  foot.append(get);
  if (server.fingerprints?.length) menu.append(web);
  menu.append(client, rule, foot);

  menu.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    const at = button.getBoundingClientRect();
    menu.style.top = `${at.bottom + 3}px`;
    menu.style.right = `${Math.max(8, document.documentElement.clientWidth - at.right)}px`;
  });
  menu.addEventListener("toggle", (event) => {
    const open = event.newState === "open";
    button.setAttribute("aria-expanded", String(open));
    if (!open) return onClosed();
    const at = button.getBoundingClientRect();
    const height = menu.offsetHeight;
    if (at.bottom + 3 + height > window.innerHeight && at.top - 3 - height > 0) {
      menu.style.top = `${at.top - 3 - height}px`;
    }
    (server.fingerprints?.length ? web : client).focus();
  });
  menu.addEventListener("keydown", (event) => moveFocus(menu, event));

  cell.append(button, menu);
  return cell;
}

/** Closes any open Play menu: the page scrolled or resized under it. */
function closeMenus(): void {
  for (const menu of document.querySelectorAll<HTMLElement>(`.${css.menu}:popover-open`)) menu.hidePopover();
}

/** The map's name on a tile coloured by its type, for a map without a picture or one that didn't load. */
function nameTileOf(map: string, game: ListedGame): HTMLSpanElement {
  // Counter-Strike's prefixes say the map's type. Another game's names have none, and take the game's colour.
  const { kind, tag, name } = game === "cs16" ? nameTile(map) : { kind: game, tag: "", name: map };
  const tile = element("span", `${css.thumb} ${css.tile}`);
  tile.dataset.kind = kind;
  tile.style.setProperty("--chars", String(name.length));
  tile.setAttribute("aria-hidden", "true");
  if (tag) tile.append(element("small", undefined, tag));
  tile.append(element("b", undefined, name));
  return tile;
}

/** The map's thumbnail: its picture, loaded when the row scrolls near, or its name tile. */
function thumbnail({ map, game }: ListedGameServer): HTMLElement {
  const picture = game === "cs16" ? mapPicture(map, "thumb", PICTURES) : undefined;
  if (!picture) return nameTileOf(map, game);
  const image = element("img", css.thumb);
  image.src = picture.src;
  image.alt = "";
  image.width = THUMB.width;
  image.height = THUMB.height;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => image.replaceWith(nameTileOf(map, game)), { once: true });
  return image;
}

function row(
  server: ListedGameServer,
  flags: ReturnType<typeof countryFlags>,
  onMenuClosed: () => void,
): HTMLTableRowElement {
  const tr = element("tr", isFull(server) ? css.full : undefined);

  const name = element("td", css.name);
  const identity = element("span", css.identity);
  const mode = element("span", css.mode);
  mode.append(symbol(`mode-${server.mode}`), modeText(server));
  identity.append(flags.button(server.country), element("strong", undefined, server.name), mode);
  name.append(identity);

  const players = element("td", css.players);
  const wrap = element("span");
  const bar = element("span", css.bar);
  bar.setAttribute("aria-hidden", "true");
  const level = element("i");
  level.style.width = `${fill(server)}%`;
  bar.append(level);
  wrap.append(playersText(server), bar);
  players.append(wrap);

  const map = element("td", css.map);
  const mapLine = element("span");
  mapLine.append(thumbnail(server), element("span", undefined, server.map));
  map.append(mapLine);

  const address = element("td", css.address);
  const line = element("span");
  line.append(element("code", undefined, server.address), copyButton(server.address));
  address.append(line, element("span", css.version, `Version ${server.version}`));

  tr.append(name, map, address, players, playCell(server, onMenuClosed));
  return tr;
}

/** A game's block on the page: its count, its rows, the line in place of them, and its Fold button. */
function blockView(game: ListedGame) {
  const root = document.querySelector<HTMLElement>(`[data-block="${game}"]`);
  const online = root?.querySelector<HTMLElement>("[data-online]");
  const rows = root?.querySelector<HTMLTableSectionElement>("[data-rows]");
  const table = rows?.closest("table");
  const note = root?.querySelector<HTMLElement>("[data-note]");
  const button = root?.querySelector<HTMLButtonElement>("[data-fold]");
  const text = button?.querySelector<HTMLElement>("[data-fold-text]");
  const body = button && document.getElementById(button.getAttribute("aria-controls") ?? "");
  const link = document.querySelector<HTMLElement>(`[data-people="${game}"]`);
  if (!root || !online || !rows || !table || !note || !button || !text || !body || !link) return undefined;

  const fold = (folded: boolean) => {
    body.hidden = folded;
    button.setAttribute("aria-expanded", String(!folded));
    text.textContent = folded ? "Show ▾" : "Fold ▴";
  };
  fold(false);
  button.addEventListener("click", () => fold(!body.hidden));
  return {
    root,
    rows,
    /** The count beside the game's link at the top, which shows even while its block doesn't. */
    link,
    unfold: () => fold(false),
    show(block: Block | undefined, rowOf: (server: ListedGameServer) => HTMLTableRowElement) {
      root.hidden = !block;
      if (!block) return rows.replaceChildren();
      online.textContent = `${count(block.online.people, "player")} on ${count(block.online.servers, "server")}`;
      rows.replaceChildren(...block.servers.map(rowOf));
      table.hidden = block.servers.length === 0;
      note.textContent = block.note;
    },
  };
}

const modeLabel = (mode: ModeFilter): string => (mode === "all" ? "All modes" : MODES[mode]);

export function start(): void {
  const message = document.querySelector<HTMLElement>("[data-message]");
  const updated = document.querySelector<HTMLElement>("[data-updated]");
  const query = document.querySelector<HTMLInputElement>("[data-query]");
  const modeSelect = document.querySelector<HTMLSelectElement>("[data-mode]");
  const sortSelect = document.querySelector<HTMLSelectElement>("[data-sort]");
  const hideEmpty = document.querySelector<HTMLInputElement>("[data-hide-empty]");
  const hideFull = document.querySelector<HTMLInputElement>("[data-hide-full]");
  const refresh = document.querySelector<HTMLButtonElement>("[data-refresh]");
  const sortButtons = [...document.querySelectorAll<HTMLButtonElement>("button[data-sort-by]")];
  const views = GAME_ORDER.flatMap((game) => {
    const block = blockView(game);
    return block ? [{ game, ...block }] : [];
  });
  if (
    views.length !== GAME_ORDER.length ||
    !message ||
    !updated ||
    !query ||
    !modeSelect ||
    !sortSelect ||
    !hideEmpty ||
    !hideFull ||
    !refresh
  ) {
    return;
  }

  const flags = countryFlags(() => symbol("country-unknown"));
  let list: GameServerList | undefined;
  let loading: AbortController | undefined;
  let view: View = readView(location.search);
  // A refresh that came while a Play menu was open, shown once it closes, so the menu isn't pulled from under the
  // player.
  let held = false;
  const menuOpen = () => views.some(({ rows }) => rows.querySelector(":popover-open") !== null);
  const afterMenu = () => {
    if (!held) return;
    held = false;
    render();
  };

  const say = (text: string, error = false) => {
    message.textContent = text;
    if (css.error) message.classList.toggle(css.error, error);
  };

  const filters = (): Filters => ({
    query: query.value,
    hideEmpty: hideEmpty.checked,
    hideFull: hideFull.checked,
    mode: view.mode,
  });

  /** The headers' arrows and aria-sort, and the phone's drop-down, for the current sort. */
  const showSort = () => {
    for (const th of document.querySelectorAll("th[aria-sort]")) th.removeAttribute("aria-sort");
    for (const button of sortButtons) {
      const on = button.dataset.sortBy === view.sort.key;
      if (on) button.closest("th")?.setAttribute("aria-sort", view.sort.dir === "asc" ? "ascending" : "descending");
      button.setAttribute("aria-pressed", String(on));
      const arrow = button.querySelector(`.${css.arrow}`);
      if (arrow) arrow.textContent = on ? (view.sort.dir === "asc" ? "▲" : "▼") : "";
    }
    sortSelect.value = view.sort.key;
  };

  const showModes = () => {
    // Each game's modes under its name. The choices come in the games' order, so a new name starts a new group.
    const groups = new Map<ListedGame, HTMLOptGroupElement>();
    modeSelect.replaceChildren();
    for (const { mode, count: n } of modeChoices(list?.servers ?? [], filters())) {
      // Counts once the list is in; before that, just the names.
      const option = element("option", undefined, list ? `${modeLabel(mode)} (${n})` : modeLabel(mode));
      option.value = mode;
      const game = gameOfMode(mode);
      let group = game && groups.get(game);
      if (game && !group) {
        group = element("optgroup");
        group.label = GAMES[game].name;
        groups.set(game, group);
        modeSelect.append(group);
      }
      (group ?? modeSelect).append(option);
    }
    modeSelect.value = view.mode;
  };

  const render = () => {
    showSort();
    showModes();
    if (!list) return;
    const { servers } = list;
    const shown = blocks(servers, filters(), view.sort);
    flags.hide();
    for (const block of views) {
      const online = totals(servers.filter((server) => server.game === block.game));
      block.link.textContent = count(online.people, "player");
      block.show(
        shown.find(({ game }) => game === block.game),
        (server) => row(server, flags, afterMenu),
      );
    }
    say("");
  };

  /** A new mode or sort: shown at once, and kept in the address for links and the back button's page. */
  const change = (next: Partial<View>) => {
    view = { ...view, ...next };
    history.replaceState(history.state, "", `${location.pathname}${viewQuery(view)}${location.hash}`);
    render();
  };

  const tick = () => {
    if (list) updated.textContent = `Checked every 3 minutes · updated ${ago(list.generatedAt, Date.now())}`;
  };

  const load = async () => {
    loading?.abort();
    const controller = new AbortController();
    loading = controller;
    refresh.disabled = true;
    try {
      const first = !list;
      list = await fetchServers(controller.signal);
      showLive(list);
      if (menuOpen()) held = true;
      else render();
      // The blocks show with their servers, so an address that names one can only be followed now.
      if (first) reveal(location.hash)?.scrollIntoView();
      tick();
    } catch (error) {
      if (controller.signal.aborted) return;
      showLiveError();
      if (!list) say("The server list can't be reached right now. Try again in a minute.", true);
      console.error(error);
    } finally {
      if (loading === controller) refresh.disabled = false;
    }
  };

  query.addEventListener("input", render);
  hideEmpty.addEventListener("change", render);
  hideFull.addEventListener("change", render);
  modeSelect.addEventListener("change", () => {
    if (isModeFilter(modeSelect.value)) change({ mode: modeSelect.value });
  });
  sortSelect.addEventListener("change", () => {
    const key = sortSelect.value;
    if (isSortKey(key)) change({ sort: { key, dir: SORTS[key].dir } });
  });
  for (const button of sortButtons) {
    button.addEventListener("click", () => {
      const key = button.dataset.sortBy;
      if (isSortKey(key)) change({ sort: toggleSort(view.sort, key) });
    });
  }
  // A link to a game shows its block, folded away or hidden by the other game's mode as it may be.
  const reveal = (hash: string): HTMLElement | undefined => {
    const block = views.find(({ root }) => `#${root.id}` === hash);
    if (!block) return undefined;
    if (block.root.hidden && list) change({ mode: "all" });
    block.unfold();
    return block.root;
  };
  for (const { root } of views) {
    const link = document.querySelector<HTMLAnchorElement>(`a[href="#${root.id}"]`);
    link?.addEventListener("click", () => reveal(`#${root.id}`));
  }
  refresh.addEventListener("click", () => void load());
  window.addEventListener("scroll", closeMenus, { capture: true, passive: true });
  window.addEventListener("resize", closeMenus);
  setInterval(tick, 10_000);
  setInterval(() => {
    if (document.visibilityState === "visible") void load();
  }, REFRESH);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && list && Date.now() - list.generatedAt > REFRESH) void load();
  });
  render();
  void load();
}
