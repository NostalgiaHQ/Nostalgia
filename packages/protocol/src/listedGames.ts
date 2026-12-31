// The games on the site's list. No dependencies: Nostalgia Server asks as well (joins.ts), and it installs none of this
// package's.

/** The games a listed server can run, by the ids its status reply names them with. An id is never renamed or reused. */
export const LISTED_GAMES = ["cs16", "quake3", "hldm", "dod", "et"] as const;
export type ListedGame = (typeof LISTED_GAMES)[number];
