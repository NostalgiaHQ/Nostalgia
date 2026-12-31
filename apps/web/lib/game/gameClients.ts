// What each game's client takes of ours: which of our screens go over it, and which of a player profile's settings mean
// something to it. By the game's folder; the settings window, the join's commands and the game screen all ask here.
import type { WebMod } from "@nostalgia/protocol";

export type GameClient = {
  /** Our screens over the game: Counter-Strike's match (match/attach), Half-Life's suit (halflife/attach) or Day of
   * Defeat's front (dod/attach). */
  hud: "match" | "suit" | "front";
  /** Which of a profile's crosshairs is the game's: its client draws Counter-Strike's, our HUD Half-Life's. Null for one
   * whose crosshair can't be chosen: Day of Defeat's is as wide as the weapon scatters. */
  crosshair: "crosshair" | "suitCrosshair" | null;
  /** Our HUD has the radar. */
  radar: boolean;
  /** The scoreboard shows the flags of players' countries. */
  flags: boolean;
  /** The weapon can be held in the left hand. */
  leftHand: boolean;
  /** Its client is cs16-client, with that one's settings for shadows, smoke, blood and the rest (setup/graphics). */
  effects: boolean;
  /** Our screens have the roulette between rounds. */
  roulette: boolean;
};

export const GAME_CLIENTS: Readonly<Record<WebMod, GameClient>> = {
  cstrike: {
    hud: "match",
    crosshair: "crosshair",
    radar: true,
    flags: true,
    leftHand: true,
    effects: true,
    roulette: true,
  },
  valve: {
    hud: "suit",
    crosshair: "suitCrosshair",
    radar: false,
    flags: false,
    leftHand: false,
    effects: false,
    roulette: false,
  },
  dod: {
    hud: "front",
    crosshair: null,
    radar: true,
    flags: true,
    leftHand: false,
    effects: false,
    roulette: false,
  },
};

/** Whether a server's mode shows our radar: its game has it, and the mode doesn't take it away, as Realism does. */
export const showsRadar = (mod: WebMod, mode: string | undefined): boolean =>
  GAME_CLIENTS[mod].radar && mode !== "dodrealism";
