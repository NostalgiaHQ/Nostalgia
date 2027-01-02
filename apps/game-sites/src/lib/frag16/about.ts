// What frag16.com says about each game under its list, for visitors and for search engines: what it is called, what there
// is to play, and the game's own site. "What you play" is ours to keep true: see GAME_MODES in @nostalgia/protocol.
import type { ListedGame } from "@nostalgia/protocol";
import { GAME_SITES, type GameSite, siteUrl } from "@nostalgia/protocol/gameSites";

const TEXTS: Readonly<Record<ListedGame, string>> = {
  cs16: "Bomb and hostage maps by the original rules, plus Zombie Plague, Warcraft 3, Deathmatch, GunGame and Tower Defence.",
  quake3: "Rockets and railguns in Free for All, Team Deathmatch, Tournament and Capture the Flag.",
  hldm: "Crossfire, Stalkyard and the rest, in Deathmatch, Instagib, Last Man Standing and Capture the Flag.",
  dod: "Allies against Axis on Anzio, Avalanche and 20 more maps. Take every flag, or blow up what the other side guards.",
  et: "One side attacks, the other defends, and five classes need each other to win.",
  openarena: "The free arena shooter, penguin included. Free for All, Tournament, Elimination and two team modes.",
};

/** The games in the order of their own sites, each with its site. */
export const ABOUT: readonly { site: GameSite; href: string; text: string }[] = Object.values(GAME_SITES).map(
  (site) => ({
    site,
    href: siteUrl(site),
    text: TEXTS[site.game],
  }),
);
