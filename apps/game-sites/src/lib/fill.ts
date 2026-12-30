// What the Worker writes into a site's page before sending it: that game's servers, in the first order anyone sees. The
// page marks the places. worker.ts applies this with HTMLRewriter.
import type { GameSite } from "@nostalgia/protocol/gameSites";
import type { Filling } from "@nostalgia/registry/src/pages";
import { bar, countText, fullness, modeCount, playUrl, rows, tabs } from "./rows";
import { FIRST_VIEW, quickest, selected, type Server, serversOf, shown } from "./view";

export function fillings(site: GameSite, all: readonly Server[]): Filling[] {
  const servers = serversOf(site, all);
  const list = shown(servers, FIRST_VIEW);
  const chosen = selected(list);
  const quick = quickest(servers);
  const html = (selector: string, content: string): Filling => ({
    selector,
    write: (place) => place.setInnerContent(content, { html: true }),
  });
  return [
    { selector: "[data-servers]", write: (place) => place.setAttribute("data-servers", fullness(servers)) },
    html("[data-rows]", String(rows(site, list, chosen))),
    html("[data-tabs]", String(tabs(site, servers, "all"))),
    html("[data-bar]", String(bar(site, servers, chosen))),
    { selector: "[data-count]", write: (place) => place.setInnerContent(countText(servers, list)) },
    {
      selector: "[data-mode-count]",
      write: (place) => place.setInnerContent(modeCount(servers, place.getAttribute("data-mode-count") ?? "")),
    },
    {
      selector: "[data-quick]",
      write(place) {
        if (!quick) return;
        place.setAttribute("href", playUrl(site, quick));
        place.removeAttribute("hidden");
      },
    },
  ];
}
