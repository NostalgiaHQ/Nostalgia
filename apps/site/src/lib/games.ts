// The games' pages: one for each of Counter-Strike's modes, one for Quake III Arena and one for Half-Life (their text is in content/games),
// the tiles that lead to them, and the picture each mode shows.
import type { ListedGame, ListedGameServer } from "@nostalgia/protocol";
import type { ModeFilter } from "./servers";

/** The mode pictures, by file name in apps/server/src/assets/art. `home` is for pages about no one mode. */
export const ART_NAMES = [
  "home",
  "classic",
  "zombie",
  "war3",
  "csdm",
  "gungame",
  "q3ffa",
  "q3tdm",
  "q3duel",
  "q3ctf",
  "hlffa",
  "hltdm",
  "hlinstagib",
  "hllms",
  "hlctf",
] as const;
export type ArtName = (typeof ART_NAMES)[number];

export type Mode = Exclude<ModeFilter, "all" | "unknown">;
export type ModeTile = { mode: Mode; game: ListedGame; name: string; text: string; href: string; art: ArtName };

const page = (slug: string): string => `/games/${slug}/`;
export const QUAKE3_PAGE = page("quake-3");
export const HALFLIFE_PAGE = page("half-life");

/** Every mode, in the list's order. Quake III Arena's share a page, each at its own heading, and so do Half-Life's. */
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
    text: "No rounds and no bomb. Choose your guns and come back a second after dying.",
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
    mode: "q3ffa",
    game: "quake3",
    name: "Free for All",
    text: "Quake III Arena, everyone against everyone.",
    href: `${QUAKE3_PAGE}#free-for-all`,
    art: "q3ffa",
  },
  {
    mode: "q3tdm",
    game: "quake3",
    name: "Team Deathmatch",
    text: "Quake III Arena, red against blue.",
    href: `${QUAKE3_PAGE}#team-deathmatch`,
    art: "q3tdm",
  },
  {
    mode: "q3duel",
    game: "quake3",
    name: "Tournament",
    text: "Quake III Arena, one against one. The winner stays on.",
    href: `${QUAKE3_PAGE}#tournament`,
    art: "q3duel",
  },
  {
    mode: "q3ctf",
    game: "quake3",
    name: "Capture the Flag",
    text: "Quake III Arena, two teams and two flags.",
    href: `${QUAKE3_PAGE}#capture-the-flag`,
    art: "q3ctf",
  },
  {
    mode: "hlffa",
    game: "hldm",
    name: "Deathmatch",
    text: "Half-Life on Crossfire and the rest, everyone for themselves.",
    href: `${HALFLIFE_PAGE}#deathmatch`,
    art: "hlffa",
  },
  {
    mode: "hltdm",
    game: "hldm",
    name: "Team Deathmatch",
    text: "Half-Life, soldiers against scientists.",
    href: `${HALFLIFE_PAGE}#team-deathmatch`,
    art: "hltdm",
  },
  {
    mode: "hlinstagib",
    game: "hldm",
    name: "Instagib",
    text: "Half-Life with one gun: a single hit from the tau cannon kills.",
    href: `${HALFLIFE_PAGE}#instagib`,
    art: "hlinstagib",
  },
  {
    mode: "hllms",
    game: "hldm",
    name: "Last Man Standing",
    text: "Half-Life in short rounds: every weapon, one life, and the last one alive wins.",
    href: `${HALFLIFE_PAGE}#last-man-standing`,
    art: "hllms",
  },
  {
    mode: "hlctf",
    game: "hldm",
    name: "Capture the Flag",
    text: "Half-Life in two teams: steal their flag and bring it to your own.",
    href: `${HALFLIFE_PAGE}#capture-the-flag`,
    art: "hlctf",
  },
];

/** A mode's picture; a mode without one takes its game's first. */
export const artOf = ({ game, mode }: Pick<ListedGameServer, "game" | "mode">): ArtName =>
  MODE_TILES.find((tile) => tile.mode === mode)?.art ?? MODE_TILES.find((tile) => tile.game === game)?.art ?? "home";

/** The small square picture of a mode, at an address that stays the same, so the Worker can write it too. */
export const thumbSrc = (art: ArtName): string => `/art/${art}.webp`;
/** Its side in pixels, twice what a row shows it at. */
export const THUMB_SIZE = 120;
