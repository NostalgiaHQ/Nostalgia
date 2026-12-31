// The window's pages that play a game. The launcher is index.html.
import type { ListedGame } from "@nostalgia/protocol";

/** The page that plays each game (scripts/build.ts makes them). */
export const GAME_PAGES: Record<ListedGame, string> = {
  cs16: "game.html",
  hldm: "game.html",
  dod: "game.html",
  quake3: "quake3.html",
  et: "et.html",
  openarena: "openarena.html",
};
