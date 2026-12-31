// The sites with a game's own menu: behind the list stands the picture of the chosen server's mode.
import { artOf } from "@nostalgia/site/src/lib/games";
import { MENU, modeCount } from "../lib/rows";
import { startList } from "./list";

startList({
  drawing: MENU,
  drawn({ servers }) {
    for (const place of document.querySelectorAll<HTMLElement>("[data-mode-count]"))
      place.textContent = modeCount(servers, place.dataset.modeCount!);
  },
  picked({ chosen }) {
    if (chosen) document.body.style.setProperty("--pic", `url("/art/${artOf(chosen)}.webp")`);
  },
});
