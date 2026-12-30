// The games the Xash3D engine runs, by the folder each one's files are in (the engine's `-game`): what everything that
// serves, joins or shows such a game has to know of it. A new one is a line in each of this file's lists. What one of our
// programs alone needs is in a table of its own, by the same folders (packages/content games.ts, apps/web
// lib/game/gameClients.ts).
import { DOD_MODES, GAME_MODES, HLDM_MODES } from "./modes.ts";

/** The game folders a server can run. */
export const gameMods = ["cstrike", "valve", "dod"] as const;
export type GameMod = (typeof gameMods)[number];

/**
 * Those of them a browser can play: the ones with a build of the game's client for it. The play page, its content and the
 * desktop client know these alone, so a game added here makes the compiler name every table of theirs that lacks it.
 */
export const webMods = ["cstrike", "valve", "dod"] as const satisfies readonly GameMod[];
export type WebMod = (typeof webMods)[number];

type Mod = {
  /** The game's id on the site's list (LISTED_GAMES). */
  game: string;
  /** Its name, as a player reads it. */
  name: string;
  /** Where its files are, in the order the engine looks: its own folder, then those of the game it is a mod of. */
  folders: readonly GameMod[];
  /** Its modes. The first is what a server that names none is taken to run. */
  modes: readonly string[];
};

export const MODS = {
  cstrike: { game: "cs16", name: "Counter-Strike", folders: ["cstrike", "valve"], modes: GAME_MODES },
  valve: { game: "hldm", name: "Half-Life", folders: ["valve"], modes: HLDM_MODES },
  dod: { game: "dod", name: "Day of Defeat", folders: ["dod", "valve"], modes: DOD_MODES },
} as const satisfies Readonly<Record<GameMod, Mod>>;

/** What a server the browser plays can say it runs; "unknown" is one of a newer release. */
export type WebMode = (typeof MODS)[WebMod]["modes"][number] | "unknown";

/**
 * Those of them on the site's list, which its pages and the desktop client join from. Day of Defeat isn't on it: its
 * servers are played from their own page.
 */
export const siteMods = ["cstrike", "valve"] as const satisfies readonly WebMod[];
export type SiteMod = (typeof siteMods)[number];

/** The games on the site's list that this engine runs. */
export type GoldSrcGame = (typeof MODS)[SiteMod]["game"];

const has = (mod: GameMod, mode: string | undefined) => MODS[mod].modes.some((known) => known === mode);

/** The game folder a server of `mode` runs, for the engine and its content: Counter-Strike's for an unknown one. */
export const modOf = (mode: string | undefined): WebMod => webMods.find((mod) => has(mod, mode)) ?? "cstrike";

/** The folder one of the site's games runs in. */
export function modOfGame(game: GoldSrcGame): SiteMod {
  const found = siteMods.find((mod) => MODS[mod].game === game);
  if (!found) throw new Error(`${game} has no game folder.`);
  return found;
}

/**
 * `mode` for a server known to run `game`. One that says no mode, or one of a newer release, still runs that game: where
 * its mode would name another, the game's first mode stands in.
 */
export const modeIn = <T extends string>(game: GoldSrcGame, mode: T | undefined) => {
  const mod = modOfGame(game);
  return modOf(mode) === mod ? mode : MODS[mod].modes[0];
};

/** Whether a path starts with a game's folder (`cstrike/maps/…`), in any case. */
export const inGameFolder = (path: string): boolean => gameMods.some((mod) => path.toLowerCase().startsWith(`${mod}/`));
