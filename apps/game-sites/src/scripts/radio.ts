// Enemy Territory's field radio: the scale with a station for every server, the needle and the knob that turn with the
// choice, the drums and the meter. Tuning chooses a server, as a click in the list does.
import { totals } from "@nostalgia/site/src/lib/servers";
import { mapName } from "../lib/etMaps";
import { handAt, needleAt, onMap, RADIO, SORT_WORDS, stations } from "../lib/radio";
import { placesText, serverCount } from "../lib/rows";
import { digits, type Glass, lettering, nearest, placeOf, pointing, spanning, units } from "../lib/scale";
import type { Server, SortKey } from "../lib/view";
import { find, type List, type Shown, startList } from "./list";

const LINES = { desktop: 4, phone: 3 };
/** How far the knob turns for one server, in pixels of the pointer's way. */
const TURN = 7;

const phone = matchMedia("(max-width: 760px)");
const shell = find("[data-servers]");
const dial = find("[data-dial]");
const glass = find("[data-glass]");
const knob = find("[data-knob]");
const hint = find("[data-hint]");
const rail = find("[data-rail]");
const well = find("[data-well]");
const strip = find("[data-bar]");
const holder = find("[data-stations]");
const under = find("[data-units]");

const pen = document.createElement("canvas").getContext("2d")!;
function wide(text: string, font = "600 13px"): number {
  pen.font = `${font} "National Park", sans-serif`;
  return pen.measureText(text).width;
}
const size = (): Glass => ({
  width: glass.clientWidth,
  pad: Number.parseFloat(getComputedStyle(glass).getPropertyValue("--pad")),
});

/** Moves the stations that are there to their new places, brings in new ones and takes away those that left. */
function drawStations(list: readonly Server[]): void {
  const there = new Map([...holder.querySelectorAll<HTMLElement>("[data-st]")].map((el) => [el.dataset.st!, el]));
  const drawn = document.createElement("template");
  drawn.innerHTML = String(stations(list));
  for (const next of drawn.content.querySelectorAll<HTMLElement>("[data-st]")) {
    const old = there.get(next.dataset.st!);
    there.delete(next.dataset.st!);
    if (!old) {
      holder.append(next);
      continue;
    }
    old.style.cssText = next.style.cssText;
    old.querySelector("b")!.textContent = next.querySelector("b")!.textContent;
  }
  for (const gone of there.values()) gone.remove();
}

/** Writes the names there is room for, and the sorted column's values under the scale. */
function letter({ list, view }: Shown): void {
  const at = size();
  const names = lettering(at, list, phone.matches ? LINES.phone : LINES.desktop, wide);
  for (const el of holder.querySelectorAll<HTMLElement>("[data-st]")) {
    const place = names.get(el.dataset.st!);
    el.classList.toggle("named", Boolean(place));
    el.classList.toggle("back", Boolean(place?.back));
    if (place) el.style.setProperty("--row", String(place.row));
  }
  const of = units(list, view.by, mapName);
  const spans = view.by === "map" || view.by === "country";
  const gap = view.by === "name" ? 9 : phone.matches ? 16 : 34;
  const { written, cuts } = spans
    ? spanning(at, of, list.length, wide)
    : { written: pointing(at, of, list.length, gap, wide, view.by === "players" ? " playing" : ""), cuts: [] };
  under.replaceChildren(
    ...cuts.map((x) => mark("cut", x)),
    ...written.map(({ text, left, tick }) => {
      const el = mark(tick === undefined ? "unit mid" : "unit", left);
      el.textContent = text;
      if (tick !== undefined) el.style.setProperty("--tick", `${tick - 0.75}px`);
      return el;
    }),
  );
}
function mark(className: string, x: number): HTMLElement {
  const el = document.createElement("span");
  el.className = className;
  el.style.left = `${x}px`;
  return el;
}

function drawCounters({ list, servers }: Shown): void {
  for (const [key, n] of Object.entries({ servers: list.length, people: totals(list).people })) {
    const drums = document.querySelectorAll<HTMLElement>(`[data-drums="${key}"] b`);
    digits(n).forEach((digit, index) => drums[index]?.style.setProperty("--n", digit));
  }
  for (const card of document.querySelectorAll<HTMLElement>("[data-map-count]"))
    card.textContent = serverCount(onMap(servers, card.dataset.mapCount!));
}

function drawHeads({ view }: Shown): void {
  for (const head of document.querySelectorAll<HTMLElement>("[data-by]"))
    head.querySelector("small")!.textContent =
      head.dataset.by === view.by ? SORT_WORDS[head.dataset.by as SortKey][view.dir] : "";
}

/** Marks on the scale which servers the list shows at the moment. */
function drawRail({ list }: Shown): void {
  const row = well.querySelector("tbody tr");
  rail.hidden = !row;
  if (!row) return;
  const box = row.getBoundingClientRect();
  const from = well.querySelector("thead")!.getBoundingClientRect().bottom;
  const to = phone.matches ? strip.getBoundingClientRect().top : well.getBoundingClientRect().bottom;
  const last = list.length - 1;
  const first = Math.max(0, Math.min(last, Math.ceil((from - box.top) / box.height - 0.4)));
  const end = Math.max(first, Math.min(last, Math.floor((to - box.top) / box.height - 0.6)));
  rail.hidden = end - first >= last;
  const at = size();
  const left = placeOf(at, first, list.length);
  rail.style.left = `${left - 3}px`;
  rail.style.width = `${placeOf(at, end, list.length) - left + 6}px`;
}

let hand: number | undefined;
/** The needle, the knob and the meter, and what a screen reader hears of them. */
function point({ list, chosen }: Shown): void {
  dial.style.cssText = needleAt(list, chosen);
  for (const el of holder.querySelectorAll<HTMLElement>("[data-st]"))
    el.classList.toggle("on", el.dataset.st === chosen?.address);
  glass.setAttribute("aria-valuemax", String(Math.max(1, list.length)));
  glass.setAttribute("aria-valuenow", String(chosen ? list.indexOf(chosen) + 1 : 1));
  glass.setAttribute(
    "aria-valuetext",
    chosen ? `${chosen.name}, ${mapName(chosen.map)}, ${placesText(chosen)}` : "No server",
  );
  // The meter's hand travels from where it was.
  if (hand !== undefined) strip.style.setProperty("--from", `${hand}deg`);
  hand = chosen && handAt(chosen);
}

function tell(server: Server | undefined, { list }: Shown): void {
  hint.hidden = !server;
  if (!server) return;
  hint.textContent = `${server.name}, ${placesText(server)}`;
  const at = size();
  const half = wide(hint.textContent, "500 14px") / 2 + 14;
  hint.style.left = `${Math.max(half - 4, Math.min(at.width - half + 4, placeOf(at, list.indexOf(server), list.length)))}px`;
}

/** Choosing by hand: along the glass, with the knob, or with the keys while the glass has them. */
function tuning(list: List): void {
  const under = (event: PointerEvent): Server | undefined => {
    const x = event.clientX - glass.getBoundingClientRect().left - glass.clientLeft;
    return list.now().list[nearest(size(), x, list.now().list.length)];
  };
  /** Chooses `server` and brings its row into view. */
  const tune = (server: Server | undefined): void => {
    if (!server || server === list.now().chosen) return;
    list.pick(server);
    well.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", behavior: "instant" });
  };
  let held = false;
  glass.addEventListener("pointerdown", (event) => {
    if (list.now().list.length === 0) return;
    held = true;
    glass.setPointerCapture(event.pointerId);
    glass.classList.add("live");
    tune(under(event));
    tell(under(event), list.now());
  });
  glass.addEventListener("pointermove", (event) => {
    if (held) tune(under(event));
    tell(under(event), list.now());
  });
  for (const over of ["pointerup", "pointercancel"] as const)
    glass.addEventListener(over, () => {
      held = false;
      glass.classList.remove("live");
    });
  glass.addEventListener("pointerleave", () => {
    if (!held) tell(undefined, list.now());
  });
  glass.addEventListener("blur", () => tell(undefined, list.now()));
  glass.addEventListener("keydown", (event) => {
    if (event.key === "Enter") return strip.querySelector<HTMLAnchorElement>("a.go")?.click();
    const all = list.now().list.length;
    const step = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
      Home: -all,
      End: all,
    }[event.key];
    if (!step) return;
    event.preventDefault();
    tune(list.beside(step));
    tell(list.now().chosen, list.now());
  });

  let from: number | undefined;
  let turned = false;
  knob.addEventListener("pointerdown", (event) => {
    from = event.clientX - event.clientY;
    turned = false;
    knob.setPointerCapture(event.pointerId);
  });
  knob.addEventListener("pointermove", (event) => {
    if (from === undefined) return;
    const steps = Math.trunc((event.clientX - event.clientY - from) / TURN);
    if (!steps) return;
    from += steps * TURN;
    turned = true;
    tune(list.beside(steps));
  });
  knob.addEventListener("pointerup", (event) => {
    const { left, width } = knob.getBoundingClientRect();
    if (from !== undefined && !turned) tune(list.beside(event.clientX > left + width / 2 ? 1 : -1));
    from = undefined;
  });
  knob.addEventListener("pointercancel", () => (from = undefined));
  knob.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      tune(list.beside(Math.sign(event.deltaY || event.deltaX)));
    },
    { passive: false },
  );
}

let order = "";
const list = startList({
  drawing: RADIO,
  drawn(now) {
    drawStations(now.list);
    letter(now);
    drawCounters(now);
    drawHeads(now);
    // Another order or filter shows the list from its top; a fresh list of the same leaves it where it is.
    const next = JSON.stringify(now.view);
    if (order && next !== order) {
      well.scrollTop = 0;
      hint.hidden = true;
    }
    order = next;
  },
  picked(now) {
    point(now);
    drawRail(now);
  },
  silent() {
    if (shell.dataset.servers === "wait") shell.dataset.servers = "silent";
  },
});
tuning(list);

const again = (): void => {
  letter(list.now());
  drawRail(list.now());
};
addEventListener("resize", again);
well.addEventListener("scroll", () => drawRail(list.now()), { passive: true });
addEventListener("scroll", () => phone.matches && drawRail(list.now()), { passive: true });
// The names were measured in the fallback font until the page's own arrived.
void document.fonts.load('600 13px "National Park"').then(again);
