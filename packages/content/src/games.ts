// What a browser needs of each game beyond what a map names, by the game's folder. The folders themselves, and where each
// game looks for its files, are the protocol's (MODS).
import { type WebMod, screenImages } from "@nostalgia/protocol";

export type GameContent = {
  /** The list of the files any match opens, in this package's data folder. */
  baseList: string;
  /** The sounds sent whichever map is played, by folder, since they load on demand. */
  sounds: RegExp;
  /** The player models sent whichever map is played, for a game whose players pick theirs. */
  playerModels?: RegExp;
  /** Files a match opens that the base list leaves out, by their path in the game's folder. */
  unlisted?: RegExp;
  /** Pictures of the game's that the page's own screens show. */
  screens: readonly string[];
  /**
   * For a game whose servers have no plugin to tell the page of a map change ahead: the maps no server of it changes to.
   * Its engine loads the next map from the files already there, so each map comes with what all the others need too.
   */
  neverNext?: RegExp;
};

export const GAME_CONTENT: Readonly<Record<WebMod, GameContent>> = {
  cstrike: {
    baseList: "base-files.txt",
    // All of them: its radio and weapons.
    sounds: /^cstrike\/sound\//,
    // The server names its player models.
    screens: screenImages,
  },
  valve: {
    baseList: "base-files-valve.txt",
    // Those a deathmatch can play. The other 60 MB are the story's voices and monsters.
    sounds: /^valve\/sound\/(buttons|common|debris|doors|fans|hornet|items|plats|player|squeek|turret|weapons)\//,
    playerModels: /^valve\/models\/player\/([^/]+)\/\1\.(mdl|bmp)$/,
    // Its menu's 18 MB of background pictures, which the page's own screens cover.
    unlisted: /^resource\/background\//,
    screens: [],
    // Half-Life's story: its chapters, its tutorial and its demo.
    neverNext: /^(c\d+a\d|t0a0|hldemo)/i,
  },
  dod: {
    baseList: "base-files-dod.txt",
    // Its voices, weapons and men. The other 35 MB are the maps' own: each map's entities name the ones it plays.
    sounds: /^dod\/sound\/(?!ambience\/)/,
    // The six kinds of soldier; the textures of each are beside it.
    playerModels: /^dod\/models\/player\/([^/]+)\/\1t?\.mdl$/,
    screens: [],
  },
};
