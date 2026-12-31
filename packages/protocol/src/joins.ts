// How each game on the site's list is joined. The site, its play pages and the desktop client all ask here, so a new game
// says once which way it goes, and the type check fails until it does. No dependencies, so the site's pages can read this
// file alone.
import type { LISTED_GAMES } from "./modes.ts";

// Not registry.ts's, whose schemas need zod: the server app reads this file and has no zod.
type ListedGame = (typeof LISTED_GAMES)[number];

type Join = {
  /** The folder of the page that plays it, in the site's /play/. The games the Xash3D engine runs share /play/ itself. */
  page: string;
  /**
   * Its page connects to the server's host and gets the game's files from it, in the desktop client as in a browser. So the
   * client needs a server on the list with a certificate too. For the other games the client itself has the files, and it
   * reaches any server over UDP.
   */
  direct: boolean;
};

export const JOINS = {
  cs16: { page: "", direct: false },
  quake3: { page: "quake3/", direct: true },
  hldm: { page: "", direct: false },
  dod: { page: "", direct: false },
} as const satisfies Readonly<Record<ListedGame, Join>>;

/** Whether the site's list takes servers of `game`, by its id. */
export const isListed = (game: string): game is ListedGame => Object.hasOwn(JOINS, game);

/** The games whose page connects by itself. */
export type DirectGame = { [G in ListedGame]: (typeof JOINS)[G]["direct"] extends true ? G : never }[ListedGame];

export const isDirect = (game: ListedGame): game is DirectGame => JOINS[game].direct;
