// How a site draws its list: as the games' own menus do (rows.ts), as Enemy Territory's radio (radio.ts), or beside OpenArena's
// fighter (fighter.ts).
import type { GameSite } from "@nostalgia/protocol/gameSites";
import type { Html } from "@nostalgia/site/src/lib/html";
import type { Server, View } from "./view";

export type Drawing = {
  rows: (site: GameSite, list: readonly Server[], chosen: Server | undefined) => Html;
  /** The buttons that narrow the list, and what each of them names in its `data-<narrows>`. */
  tabs: (site: GameSite, servers: readonly Server[], view: View) => Html;
  narrows: "mode" | "map";
  /** The strip with the chosen server. */
  bar: (site: GameSite, servers: readonly Server[], chosen: Server | undefined) => Html;
};
