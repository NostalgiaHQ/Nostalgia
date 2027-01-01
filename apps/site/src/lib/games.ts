// The games' pages: one for each of Counter-Strike's modes, and one for each other game (their text is in content/games),
// the tiles that lead to them, and the picture each mode shows.
import type { ListedGame, ListedGameServer } from "@nostalgia/protocol";
import { GAME_SITES } from "@nostalgia/protocol/gameSites";
import { GAMES, type ModeFilter } from "./servers";

/** The mode pictures, by file name in apps/server/src/assets/art. `home` is for pages about no one mode. */
export const ART_NAMES = [
  "home",
  "classic",
  "zombie",
  "war3",
  "csdm",
  "gungame",
  "td",
  "q3ffa",
  "q3tdm",
  "q3duel",
  "q3ctf",
  "hlffa",
  "hltdm",
  "hlinstagib",
  "hllms",
  "hlctf",
  "dodobj",
  "dodtdm",
  "dodsnipers",
  "dodrealism",
  "etobj",
  "oaffa",
  "oaduel",
  "oatdm",
  "oactf",
  "oaelim",
] as const;
export type ArtName = (typeof ART_NAMES)[number];

export type Mode = Exclude<ModeFilter, "all" | "unknown">;
/** `text` doesn't name the game: the tiles always stand under its name. */
export type ModeTile = { mode: Mode; game: ListedGame; name: string; text: string; href: string; art: ArtName };

const page = (slug: string): string => `/games/${slug}/`;
export const QUAKE3_PAGE = page("quake-3");
export const HALFLIFE_PAGE = page("half-life");
export const DOD_PAGE = page("day-of-defeat");
export const ET_PAGE = page("enemy-territory");
export const OPENARENA_PAGE = page("openarena");

/** Every mode, in the list's order. Each game but Counter-Strike has one page for its modes, each at its own heading. */
export const MODE_TILES: readonly ModeTile[] = [
  {
    mode: "classic",
    game: "cs16",
    name: "Classic",
    text: "Bomb and hostage maps by the original rules, with bots to fill the teams.",
    href: page("classic"),
    art: "classic",
  },
  {
    mode: "zombie",
    game: "cs16",
    name: "Zombie Plague",
    text: "One player starts infected. The rest hold out for as long as they can.",
    href: page("zombie-plague"),
    art: "zombie",
  },
  {
    mode: "war3",
    game: "cs16",
    name: "Warcraft 3",
    text: "Pick one of eight races, earn XP and unlock skills and an ultimate.",
    href: page("warcraft-3"),
    art: "war3",
  },
  {
    mode: "csdm",
    game: "cs16",
    name: "Deathmatch",
    text: "No rounds, no bomb. Choose your guns and respawn in a second.",
    href: page("deathmatch"),
    art: "csdm",
  },
  {
    mode: "gungame",
    game: "cs16",
    name: "GunGame",
    text: "Climb a ladder of 23 weapons. A knife kill on the last level wins.",
    href: page("gungame"),
    art: "gungame",
  },
  {
    mode: "td",
    game: "cs16",
    name: "Tower Defence",
    text: "Everyone together: build turrets and hold the crystal against a hundred waves.",
    href: page("tower-defence"),
    art: "td",
  },
  {
    mode: "q3ffa",
    game: "quake3",
    name: "Free for All",
    text: "Everyone against everyone.",
    href: `${QUAKE3_PAGE}#free-for-all`,
    art: "q3ffa",
  },
  {
    mode: "q3tdm",
    game: "quake3",
    name: "Team Deathmatch",
    text: "Red against blue.",
    href: `${QUAKE3_PAGE}#team-deathmatch`,
    art: "q3tdm",
  },
  {
    mode: "q3duel",
    game: "quake3",
    name: "Tournament",
    text: "One against one. The winner stays on.",
    href: `${QUAKE3_PAGE}#tournament`,
    art: "q3duel",
  },
  {
    mode: "q3ctf",
    game: "quake3",
    name: "Capture the Flag",
    text: "Two teams and two flags.",
    href: `${QUAKE3_PAGE}#capture-the-flag`,
    art: "q3ctf",
  },
  {
    mode: "hlffa",
    game: "hldm",
    name: "Deathmatch",
    text: "Everyone for themselves, on Crossfire and the rest.",
    href: `${HALFLIFE_PAGE}#deathmatch`,
    art: "hlffa",
  },
  {
    mode: "hltdm",
    game: "hldm",
    name: "Team Deathmatch",
    text: "Soldiers against scientists.",
    href: `${HALFLIFE_PAGE}#team-deathmatch`,
    art: "hltdm",
  },
  {
    mode: "hlinstagib",
    game: "hldm",
    name: "Instagib",
    text: "One gun: a single hit from the tau cannon kills.",
    href: `${HALFLIFE_PAGE}#instagib`,
    art: "hlinstagib",
  },
  {
    mode: "hllms",
    game: "hldm",
    name: "Last Man Standing",
    text: "Short rounds: every weapon, one life, and the last one alive wins.",
    href: `${HALFLIFE_PAGE}#last-man-standing`,
    art: "hllms",
  },
  {
    mode: "hlctf",
    game: "hldm",
    name: "Capture the Flag",
    text: "Steal their flag and bring it to your own.",
    href: `${HALFLIFE_PAGE}#capture-the-flag`,
    art: "hlctf",
  },
  {
    mode: "dodobj",
    game: "dod",
    name: "Objectives",
    text: "Allies against Axis: take every flag, or blow up what the other side guards.",
    href: `${DOD_PAGE}#objectives`,
    art: "dodobj",
  },
  {
    mode: "dodtdm",
    game: "dod",
    name: "Team Deathmatch",
    text: "No flags. The first side to 100 kills wins.",
    href: `${DOD_PAGE}#team-deathmatch`,
    art: "dodtdm",
  },
  {
    mode: "dodsnipers",
    game: "dod",
    name: "Snipers Only",
    text: "Every class but the snipers is closed.",
    href: `${DOD_PAGE}#snipers-only`,
    art: "dodsnipers",
  },
  {
    mode: "dodrealism",
    game: "dod",
    name: "Realism",
    text: "No crosshair, no radar, and you can hit your own side.",
    href: `${DOD_PAGE}#realism`,
    art: "dodrealism",
  },
  {
    mode: "etobj",
    game: "et",
    name: "Objective",
    text: "One side attacks, the other defends, and five classes need each other to win.",
    href: `${ET_PAGE}#objective`,
    art: "etobj",
  },
  {
    mode: "oaffa",
    game: "openarena",
    name: "Free for All",
    text: "Everyone for themselves, penguin or not.",
    href: `${OPENARENA_PAGE}#free-for-all`,
    art: "oaffa",
  },
  {
    mode: "oaduel",
    game: "openarena",
    name: "Tournament",
    text: "One against one, while the rest wait their turn.",
    href: `${OPENARENA_PAGE}#tournament`,
    art: "oaduel",
  },
  {
    mode: "oatdm",
    game: "openarena",
    name: "Team Deathmatch",
    text: "Blue against red, and every frag counts for the team.",
    href: `${OPENARENA_PAGE}#team-deathmatch`,
    art: "oatdm",
  },
  {
    mode: "oactf",
    game: "openarena",
    name: "Capture the Flag",
    text: "Bring their flag home while yours is still there.",
    href: `${OPENARENA_PAGE}#capture-the-flag`,
    art: "oactf",
  },
  {
    mode: "oaelim",
    game: "openarena",
    name: "Elimination",
    text: "Short rounds with every weapon and one life each.",
    href: `${OPENARENA_PAGE}#elimination`,
    art: "oaelim",
  },
];

/** What a game is called beside its mark, and in a link: as on its own site, or by its name while it has none. */
export function labelsOf(game: ListedGame): { name: string; short: string } {
  const { name } = GAMES[game];
  return Object.values(GAME_SITES).find((site) => site.game === game) ?? { name, short: name };
}

/** A game's own page; for one whose modes each have theirs, its part of the Games page. */
export function gameHref(game: ListedGame): string {
  const pages = new Set(MODE_TILES.filter((tile) => tile.game === game).map(({ href }) => href.split("#", 1)[0]!));
  const [only] = pages;
  return only && pages.size === 1 ? only : `/games/#${GAMES[game].anchor}`;
}

/** A mode's picture; a mode without one takes its game's first. */
export const artOf = ({ game, mode }: Pick<ListedGameServer, "game" | "mode">): ArtName =>
  MODE_TILES.find((tile) => tile.mode === mode)?.art ?? MODE_TILES.find((tile) => tile.game === game)?.art ?? "home";

/** The small square picture of a mode, at an address that stays the same, so the Worker can write it too. */
export const thumbSrc = (art: ArtName): string => `/art/${art}.webp`;
/** Its side in pixels, twice what a row shows it at. */
export const THUMB_SIZE = 120;
