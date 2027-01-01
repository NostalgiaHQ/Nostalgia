// What the Worker writes into frag16.com's page before sending it: every game's servers, in the first order anyone sees.
import type { Filling } from "@nostalgia/registry/src/pages";
import type { Server } from "../view";
import { gameCount, note, nowText, rows } from "./rows";
import { FIRST_VIEW, shown } from "./view";

const NO_FAVOURITES: ReadonlySet<string> = new Set();

export function listFillings(servers: readonly Server[]): Filling[] {
  const list = shown(servers, FIRST_VIEW, NO_FAVOURITES);
  const html = (selector: string, content: string): Filling => ({
    selector,
    write: (place) => place.setInnerContent(content, { html: true }),
  });
  return [
    { selector: "[data-list]", write: (place) => place.setAttribute("data-list", list.length > 0 ? "some" : "none") },
    html("[data-rows]", String(rows(list, NO_FAVOURITES))),
    html("[data-note]", String(note(servers, list, FIRST_VIEW, NO_FAVOURITES))),
    html("[data-now]", String(nowText(servers))),
    {
      selector: "[data-count]",
      write: (place) => place.setInnerContent(gameCount(servers, place.getAttribute("data-count") ?? "")),
    },
  ];
}
