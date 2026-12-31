// The games' own sites, each a themed way to that game's servers (apps/game-sites). They list the servers of the
// main site and send players to its play page, which then wears the site's look and leads back to it. No dependencies,
// so the play page can read this file alone.
import type { ListedGame } from "./registry";

export type GameSiteId = "cstrike" | "quake" | "halflife" | "dayofdefeat" | "enemyterritory" | "openarena";
export type GameSite = {
  id: GameSiteId;
  host: string;
  game: ListedGame;
  /** The game's full name, and what a link calls it. */
  name: string;
  short: string;
  /** What the button that joins a server says. */
  play: string;
};

export const GAME_SITES: Record<GameSiteId, GameSite> = {
  cstrike: {
    id: "cstrike",
    host: "browser-cstrike.win",
    game: "cs16",
    name: "Counter-Strike 1.6",
    short: "Counter-Strike",
    play: "Play",
  },
  quake: {
    id: "quake",
    host: "browser-quake.win",
    game: "quake3",
    name: "Quake III Arena",
    short: "Quake",
    play: "Fight",
  },
  halflife: {
    id: "halflife",
    host: "browser-halflife.win",
    game: "hldm",
    name: "Half-Life Deathmatch",
    short: "Half-Life",
    play: "Play",
  },
  dayofdefeat: {
    id: "dayofdefeat",
    host: "browser-dayofdefeat.win",
    game: "dod",
    name: "Day of Defeat",
    short: "Day of Defeat",
    play: "Play",
  },
  enemyterritory: {
    id: "enemyterritory",
    host: "browser-enemy-territory.win",
    game: "et",
    name: "Enemy Territory",
    short: "Enemy Territory",
    play: "Play",
  },
  openarena: {
    id: "openarena",
    host: "browser-openarena.win",
    game: "openarena",
    name: "OpenArena",
    short: "OpenArena",
    play: "Play",
  },
};

export const siteUrl = ({ host }: Pick<GameSite, "host">): string => `https://${host}/`;

/** The part of a play link that names the site a player came from. */
export const FROM = "from";

/** The site a play page's query names, when it is one of ours; undefined for a visitor of the main site. */
export function siteFrom(search: string): GameSite | undefined {
  const id = new URLSearchParams(search).get(FROM);
  return id !== null && Object.hasOwn(GAME_SITES, id) ? GAME_SITES[id as GameSiteId] : undefined;
}

/** The site at a host name. */
export const siteAt = (hostname: string): GameSite | undefined =>
  Object.values(GAME_SITES).find(({ host }) => host === hostname);
