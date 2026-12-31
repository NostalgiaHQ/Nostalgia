import { existsSync } from "node:fs";
import { join } from "node:path";
import { LISTED_GAMES } from "@nostalgia/protocol";
import { isDirect } from "@nostalgia/protocol/joins";
import { expect, it } from "vitest";
import { GAME_PAGES } from "./pages";

it("has a page for every game on the list, and only games that join the same way share one", () => {
  for (const game of LISTED_GAMES) {
    const page = GAME_PAGES[game];
    expect(existsSync(join(import.meta.dirname, "..", "renderer", page)), page).toBe(true);
    const sharing = LISTED_GAMES.filter((other) => GAME_PAGES[other] === page);
    expect(new Set(sharing.map(isDirect)).size, page).toBe(1);
  }
});
