// The server list in the browser: sorts, filters and selects the servers, and asks for a fresh list now and then. The
// Worker has written the first ones in, so nothing here has to run before they can be read or joined.
import type { GameServerList } from "@nostalgia/protocol";
import { GAME_SITES, type GameSiteId } from "@nostalgia/protocol/gameSites";
import { artOf } from "@nostalgia/site/src/lib/games";
import { isModeFilter } from "@nostalgia/site/src/lib/servers";
import { bar, countText, fullness, modeCount, playUrl, rows, tabs } from "../lib/rows";
import {
  FIRST_VIEW,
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
const site = GAME_SITES[document.body.dataset.site as GameSiteId];
const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const shell = find("[data-servers]");
const body = find("[data-rows]");
const strip = find("[data-bar]");
const tools = find<HTMLFormElement>("[data-tools]");

let servers: Server[] = [];
let list: Server[] = [];
let view: View = FIRST_VIEW;
let chosen: Server | undefined;

/** Writes `html` and keeps the keyboard where it was: on the same row, column or mode. */
function redraw(place: HTMLElement, html: string, key: "address" | "mode"): void {
  const held = place.contains(document.activeElement)
    ? document.activeElement?.closest<HTMLElement>(`[data-${key}]`)?.dataset[key]
    : undefined;
  place.innerHTML = html;
  if (held) place.querySelector<HTMLElement>(`[data-${key}="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
}

function drawChosen(): void {
  strip.innerHTML = String(bar(site, servers, chosen));
  if (chosen) document.body.style.setProperty("--pic", `url("/art/${artOf(chosen)}.webp")`);
  for (const row of body.querySelectorAll<HTMLElement>("tr")) {
    const on = row.dataset.address === chosen?.address;
    row.setAttribute("aria-selected", String(on));
    row.tabIndex = on ? 0 : -1;
  }
}

function draw(): void {
  list = shown(servers, view);
  chosen = selected(list, chosen?.address);
  shell.dataset.servers = fullness(servers);
  redraw(find("[data-tabs]"), String(tabs(site, servers, view.mode)), "mode");
  redraw(body, String(rows(site, list, chosen)), "address");
  find("[data-no-match]").hidden = list.length > 0 || servers.length === 0;
  find("[data-count]").textContent = countText(servers, list);
  for (const head of document.querySelectorAll<HTMLElement>("[data-by]")) {
    const cell = head.closest("th")!;
    if (head.dataset.by === view.by) cell.setAttribute("aria-sort", view.dir);
    else cell.removeAttribute("aria-sort");
  }
  for (const place of document.querySelectorAll<HTMLElement>("[data-mode-count]"))
    place.textContent = modeCount(servers, place.dataset.modeCount!);
  const quick = quickest(servers);
  const link = document.querySelector<HTMLAnchorElement>("[data-quick]");
  if (link) {
    link.hidden = !quick;
    if (quick) link.href = playUrl(site, quick);
  }
  drawChosen();
}

async function refresh(): Promise<void> {
  try {
    const response = await fetch("/api/servers", { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return;
    servers = serversOf(site, ((await response.json()) as GameServerList).servers);
    draw();
  } catch {
    // Offline or a slow answer: the servers on the page stay, and the next turn asks again.
  }
}

function change(next: Partial<View>): void {
  view = { ...view, ...next };
  draw();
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

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const at = (selector: string) => target.closest<HTMLElement>(selector);
  const by = SORT_KEYS.find((key) => key === at("[data-by]")?.dataset.by);
  if (by) return change(sortedBy(view, by));
  const mode = at("button[data-mode]");
  if (mode && isModeFilter(mode.dataset.mode)) {
    change({ mode: mode.dataset.mode });
    if (mode.dataset.card !== undefined) shell.scrollIntoView({ block: "center" });
    return;
  }
  const button = at("[data-copy]");
  if (button) return void copy(button);
  if (at("[data-clear]")) {
    tools.reset();
    return change({ mode: "all", query: "", free: false, busy: false });
  }
  const row = at("tr[data-address]");
  if (row && !at("a")) {
    chosen = list.find(({ address }) => address === row.dataset.address);
    drawChosen();
  }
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
  const index = list.findIndex(({ address }) => address === row.dataset.address) + step;
  chosen = list[Math.max(0, Math.min(list.length - 1, index))];
  drawChosen();
  body.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
});

void refresh();
setInterval(() => {
  if (!document.hidden) void refresh();
}, REFRESH_MS);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void refresh();
});
