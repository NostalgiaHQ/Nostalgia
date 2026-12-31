// What the Worker writes into a site's page before sending it: that game's servers, in the first order anyone sees. The
// page marks the places. worker.ts applies this with HTMLRewriter.
import type { GameSite, GameSiteId } from "@nostalgia/protocol/gameSites";
import type { Filling } from "@nostalgia/registry/src/pages";
import { totals } from "@nostalgia/site/src/lib/servers";
import type { Drawing } from "./drawing";
import { FIGHTER, figureOf, lookOf } from "./fighter";
import { drums, needleAt, onMap, RADIO, stations } from "./radio";
import { countText, fullness, MENU, modeCount, playUrl, serverCount } from "./rows";
import { FIRST_VIEW, quickest, selected, type Server, serversOf, shown } from "./view";

/** The sites that don't draw their list as a game's own menu. */
const OWN_DRAWING: Partial<Record<GameSiteId, Drawing>> = { enemyterritory: RADIO, openarena: FIGHTER };

export function fillings(site: GameSite, all: readonly Server[]): Filling[] {
  const servers = serversOf(site, all);
  const list = shown(servers, FIRST_VIEW);
  const chosen = selected(list);
  const quick = quickest(servers);
  const draw = OWN_DRAWING[site.id] ?? MENU;
  const html = (selector: string, content: string): Filling => ({
    selector,
    write: (place) => place.setInnerContent(content, { html: true }),
  });
  return [
    { selector: "[data-servers]", write: (place) => place.setAttribute("data-servers", fullness(servers)) },
    html("[data-rows]", String(draw.rows(site, list, chosen))),
    html("[data-tabs]", String(draw.tabs(site, servers, FIRST_VIEW))),
    html("[data-bar]", String(draw.bar(site, servers, chosen))),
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
    // OpenArena's stage alone has these places.
    { selector: "[data-look]", write: (place) => place.setAttribute("data-look", lookOf("all", chosen)) },
    { selector: "[data-figure]", write: (place) => place.setAttribute("src", figureOf(lookOf("all", chosen))) },
    // Enemy Territory's radio alone has these places.
    { selector: "[data-dial]", write: (place) => place.setAttribute("style", needleAt(list, chosen)) },
    html("[data-stations]", String(stations(list))),
    {
      selector: "[data-drums]",
      write(place) {
        const n = place.getAttribute("data-drums") === "people" ? totals(servers).people : servers.length;
        place.setInnerContent(String(drums(n)), { html: true });
      },
    },
    {
      selector: "[data-map-count]",
      write: (place) => place.setInnerContent(serverCount(onMap(servers, place.getAttribute("data-map-count") ?? ""))),
    },
  ];
}
