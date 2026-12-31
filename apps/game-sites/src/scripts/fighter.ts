// OpenArena's site: the fighter on the stage, and the page's colour with it, follow the mode the list is narrowed to, or
// the chosen server's. The faces under the fighter narrow the list, as its tabs do.
import { FIGHTER, figureOf, lookOf } from "../lib/fighter";
import { modeCount } from "../lib/rows";
import { find, startList } from "./list";

const stage = find("[data-look]");
const figure = find<HTMLImageElement>("[data-figure]");

startList({
  drawing: FIGHTER,
  drawn({ servers, view }) {
    for (const place of document.querySelectorAll<HTMLElement>("[data-mode-count]"))
      place.textContent = modeCount(servers, place.dataset.modeCount!);
    for (const face of document.querySelectorAll<HTMLElement>("[data-cast] [data-mode]"))
      face.setAttribute("aria-pressed", String(face.dataset.mode === view.mode));
  },
  picked({ view, chosen }) {
    const look = lookOf(view.mode, chosen);
    if (stage.dataset.look === look) return;
    stage.dataset.look = look;
    figure.src = figureOf(look);
  },
});
