// frag16.com's list in the browser: sorts and filters the servers, keeps the favourites, and asks for a fresh list now
// and then. The Worker has written the first ones in, so nothing here has to run before they can be read or joined.
import type { GameServerList } from "@nostalgia/protocol";
import { GAME_ORDER } from "@nostalgia/site/src/lib/servers";
import { gameCount, note, nowText, options, rows } from "../lib/frag16/rows";
import { type Layout, readFavourites, readLayout, saveFavourites, saveLayout, storage } from "../lib/frag16/saved";
import {
  countryChoices,
  FIRST_VIEW,
  modeChoices,
  NO_FILTER,
  ofGame,
  shown,
  SORT_KEYS,
  sortedBy,
  turned,
  type View,
} from "../lib/frag16/view";
import type { Server } from "../lib/view";

const REFRESH_MS = 30_000;
const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;

const root = document.documentElement;
const panel = find(".panel");
const body = find("[data-rows]");
const tools = find<HTMLFormElement>("[data-tools]");
const field = <T extends HTMLElement>(name: string): T => tools.elements.namedItem(name) as unknown as T;
const store = storage();

const favourites = readFavourites(store);
let servers: readonly Server[] | undefined;
let view: View = FIRST_VIEW;

/** Writes `html` where it differs, so a list that stayed the same keeps its pictures, its focus and an open menu. */
const drawn = new Map<HTMLElement, string>();
function write(place: HTMLElement, html: string): void {
  if (drawn.get(place) === html) return;
  drawn.set(place, html);
  place.innerHTML = html;
}

/** Draws the rows anew and puts the keyboard back where it was: on the same server's star or way in. */
function writeRows(html: string): void {
  const held = body.contains(document.activeElement) ? document.activeElement : null;
  const address = held?.closest<HTMLElement>("[data-address]")?.dataset.address;
  const part = held?.matches("[data-star]") ? "[data-star]" : ".go";
  write(body, html);
  if (address && !body.contains(document.activeElement))
    body.querySelector<HTMLElement>(`[data-address="${CSS.escape(address)}"] ${part}`)?.focus({ preventScroll: true });
}

function drawControls(all: readonly Server[]): void {
  const mode = field<HTMLSelectElement>("mode");
  const country = field<HTMLSelectElement>("country");
  write(mode, String(options("Mode", modeChoices(all, view), view.mode)));
  write(country, String(options("Country", countryChoices(all, view), view.country)));
  mode.value = view.mode;
  country.value = view.country;
  field<HTMLSelectElement>("by").value = view.by;
  find("[data-favourites]").setAttribute("aria-pressed", String(view.favourites));
  for (const head of document.querySelectorAll<HTMLElement>("[data-by]")) {
    const cell = head.closest("th")!;
    if (head.dataset.by === view.by) cell.setAttribute("aria-sort", view.dir);
    else cell.removeAttribute("aria-sort");
  }
  for (const game of document.querySelectorAll<HTMLElement>("[data-pick]")) {
    const on = game.dataset.pick === view.game;
    game.setAttribute("aria-pressed", String(on));
    if (on) find("[data-scene]").style.backgroundImage = `url("${game.dataset.art}")`;
  }
}

function draw(): void {
  drawControls(servers ?? []);
  // Until the first answer, the page keeps the servers the Worker wrote.
  if (!servers) return;
  const list = shown(servers, view, favourites);
  panel.dataset.list = list.length > 0 ? "some" : "none";
  writeRows(String(rows(list, favourites)));
  write(find("[data-note]"), String(note(servers, list, view, favourites)));
  write(find("[data-now]"), String(nowText(servers)));
  find("[data-found]").textContent = `${list.length} of ${servers.length} servers shown`;
  for (const place of document.querySelectorAll<HTMLElement>("[data-count]"))
    place.textContent = gameCount(servers, place.dataset.count!);
}

function change(next: View): void {
  view = next;
  draw();
}

function setLayout(layout: Layout): void {
  root.dataset.layout = layout;
  for (const button of document.querySelectorAll<HTMLElement>("button[data-layout]"))
    button.setAttribute("aria-pressed", String(button.dataset.layout === layout));
}

function toggleFavourite(address: string, button: HTMLElement): void {
  if (!favourites.delete(address)) favourites.add(address);
  saveFavourites(store, favourites);
  button.setAttribute("aria-pressed", String(favourites.has(address)));
  // The order and the filter may hang on it.
  draw();
}

async function copy(button: HTMLElement): Promise<void> {
  const address = button.dataset.copy!;
  const done = await navigator.clipboard.writeText(address).then(
    () => true,
    () => false,
  );
  button.textContent = done ? "Copied" : address;
  setTimeout(() => (button.textContent = "Copy address"), 2000);
}

async function refresh(): Promise<void> {
  try {
    const response = await fetch("/api/servers", { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return;
    const all = ((await response.json()) as GameServerList).servers;
    // A newer registry may list a game this page, open since before, doesn't know.
    servers = all.filter(({ game }) => GAME_ORDER.includes(game));
  } catch {
    // Offline or a slow answer: the servers on the page stay, and the next turn asks again.
    return;
  }
  draw();
}

document.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button");
  if (!button) return;
  const { by, pick, layout } = button.dataset;
  const key = SORT_KEYS.find((one) => one === by);
  if (key) return change(sortedBy(view, key));
  if (pick !== undefined) return change(ofGame(view, GAME_ORDER.find((game) => game === pick) ?? ""));
  if (button.matches("[data-turn]")) return change(turned(view));
  if (button.matches("[data-favourites]")) return change({ ...view, favourites: !view.favourites });
  if (layout === "table" || layout === "cards") {
    saveLayout(store, layout);
    return setLayout(layout);
  }
  if (button.matches("[data-star]"))
    return toggleFavourite(button.closest<HTMLElement>("[data-address]")!.dataset.address!, button);
  if (button.matches("[data-copy]")) return void copy(button);
  if (button.matches("[data-clear]")) {
    field<HTMLInputElement>("query").value = "";
    change({ ...view, ...NO_FILTER });
    field<HTMLInputElement>("query").focus();
  }
});

tools.addEventListener("submit", (event) => event.preventDefault());
tools.addEventListener("input", (event) => {
  const { name, value } = event.target as HTMLInputElement | HTMLSelectElement;
  if (name === "query" || name === "mode" || name === "country") return change({ ...view, [name]: value });
  const key = SORT_KEYS.find((one) => one === value);
  if (name === "by" && key && key !== view.by) change(sortedBy(view, key));
});

setLayout(readLayout(store));
for (const row of body.querySelectorAll<HTMLElement>("[data-address]"))
  row.querySelector("[data-star]")?.setAttribute("aria-pressed", String(favourites.has(row.dataset.address!)));
void refresh();
setInterval(() => {
  if (!document.hidden) void refresh();
}, REFRESH_MS);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void refresh();
});
