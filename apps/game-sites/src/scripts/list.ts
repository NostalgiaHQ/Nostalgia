// The server list in the browser, for every site: sorts, filters and selects the servers, and asks for a fresh list now
// and then. The Worker has written the first ones in, so nothing here has to run before they can be read or joined. A
// site's own script starts it (menu.ts, radio.ts) and draws what only that site has.
import type { GameServerList } from "@nostalgia/protocol";
import { GAME_SITES, type GameSiteId } from "@nostalgia/protocol/gameSites";
import { isModeFilter } from "@nostalgia/site/src/lib/servers";
import type { Drawing } from "../lib/drawing";
import { countText, fullness, playUrl } from "../lib/rows";
import {
  FIRST_VIEW,
  NO_FILTER,
  quickest,
  selected,
  type Server,
  serversOf,
  shown,
  SORT_KEYS,
  sortedBy,
  type View,
} from "../lib/view";

const REFRESH_MS = 30_000;

/** What the page shows now. */
export type Shown = { servers: readonly Server[]; list: readonly Server[]; view: View; chosen: Server | undefined };
export type Look = {
  drawing: Drawing;
  /** The list was drawn anew: other servers, another order or another filter. `picked` follows. */
  drawn?: (now: Shown) => void;
  /** A server was chosen, or the chosen one drawn again. */
  picked?: (now: Shown) => void;
  /** The list couldn't be read. The servers on the page stay. */
  silent?: () => void;
};
export type List = {
  now: () => Shown;
  pick: (server: Server | undefined) => void;
  /** The server `step` places from the chosen one, as far as the list goes. */
  beside: (step: number) => Server | undefined;
};

export const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;

/** Writes `html` and keeps the keyboard where it was: on the row, mode or map with the same `data-<key>`. */
function redraw(place: HTMLElement, html: string, key: "address" | "mode" | "map"): void {
  const held = place.contains(document.activeElement)
    ? document.activeElement?.closest<HTMLElement>(`[data-${key}]`)?.dataset[key]
    : undefined;
  place.innerHTML = html;
  if (held !== undefined)
    place.querySelector<HTMLElement>(`[data-${key}="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
}

async function copy(button: HTMLElement): Promise<void> {
  const text = button.dataset.copy!;
  const done = await navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
  button.textContent = done ? "Copied" : text;
  setTimeout(() => {
    if (button.isConnected) button.textContent = "Copy address";
  }, 2000);
}

/** Runs the list on this page. Call it once. */
export function startList(look: Look): List {
  const site = GAME_SITES[document.body.dataset.site as GameSiteId];
  const { drawing } = look;
  const shell = find("[data-servers]");
  const body = find("[data-rows]");
  const strip = find("[data-bar]");
  const tabs = find("[data-tabs]");
  const tools = find<HTMLFormElement>("[data-tools]");

  let servers: Server[] = [];
  let list: Server[] = [];
  let view: View = FIRST_VIEW;
  let chosen: Server | undefined;
  const now = (): Shown => ({ servers, list, view, chosen });

  function drawChosen(): void {
    strip.innerHTML = String(drawing.bar(site, servers, chosen));
    for (const row of body.querySelectorAll<HTMLElement>("tr")) {
      const on = row.dataset.address === chosen?.address;
      row.setAttribute("aria-selected", String(on));
      row.tabIndex = on ? 0 : -1;
    }
    look.picked?.(now());
  }

  function draw(): void {
    list = shown(servers, view);
    chosen = selected(list, chosen?.address);
    shell.dataset.servers = fullness(servers);
    redraw(tabs, String(drawing.tabs(site, servers, view)), drawing.narrows);
    redraw(body, String(drawing.rows(site, list, chosen)), "address");
    find("[data-no-match]").hidden = list.length > 0 || servers.length === 0;
    for (const place of document.querySelectorAll("[data-count]")) place.textContent = countText(servers, list);
    for (const head of document.querySelectorAll<HTMLElement>("[data-by]")) {
      const cell = head.closest("th")!;
      if (head.dataset.by === view.by) cell.setAttribute("aria-sort", view.dir);
      else cell.removeAttribute("aria-sort");
    }
    const quick = quickest(servers);
    const link = document.querySelector<HTMLAnchorElement>("[data-quick]");
    if (link) {
      link.hidden = !quick;
      if (quick) link.href = playUrl(site, quick);
    }
    look.drawn?.(now());
    drawChosen();
  }

  async function refresh(): Promise<void> {
    try {
      const response = await fetch("/api/servers", { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) return look.silent?.();
      servers = serversOf(site, ((await response.json()) as GameServerList).servers);
    } catch {
      // Offline or a slow answer: the servers on the page stay, and the next turn asks again.
      return look.silent?.();
    }
    draw();
  }

  function change(next: Partial<View>): void {
    view = { ...view, ...next };
    draw();
  }

  function pick(server: Server | undefined): void {
    chosen = server;
    drawChosen();
  }

  const beside = (step: number): Server | undefined =>
    list[Math.max(0, Math.min(list.length - 1, (chosen ? list.indexOf(chosen) : 0) + step))];

  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const at = (selector: string) => target.closest<HTMLElement>(selector);
    const by = SORT_KEYS.find((key) => key === at("[data-by]")?.dataset.by);
    if (by) return change(sortedBy(view, by));
    const narrower = at("button:is([data-mode], [data-map])");
    if (narrower) {
      const { mode, map, card } = narrower.dataset;
      if (map !== undefined) change({ map });
      else if (isModeFilter(mode)) change({ mode });
      if (card !== undefined) shell.scrollIntoView({ block: "center" });
      return;
    }
    const button = at("[data-copy]");
    if (button) return void copy(button);
    if (at("[data-clear]")) {
      tools.reset();
      return change(NO_FILTER);
    }
    const row = at("tr[data-address]");
    if (row && !at("a")) pick(list.find(({ address }) => address === row.dataset.address));
  });

  tools.addEventListener("submit", (event) => event.preventDefault());
  tools.addEventListener("input", () => {
    const values = new FormData(tools);
    change({ query: String(values.get("query") ?? ""), free: values.has("free"), busy: values.has("busy") });
  });

  // Up and down move the choice, and Enter joins it, as in the games' own browsers.
  body.addEventListener("keydown", (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("tr[data-address]");
    if (!row || event.target !== row) return;
    if (event.key === "Enter") return row.querySelector<HTMLAnchorElement>("a")?.click();
    const step = { ArrowDown: 1, ArrowUp: -1, Home: -list.length, End: list.length }[event.key];
    if (!step) return;
    event.preventDefault();
    pick(beside(step));
    body.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  });

  void refresh();
  setInterval(() => {
    if (!document.hidden) void refresh();
  }, REFRESH_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  return { now, pick, beside };
}
