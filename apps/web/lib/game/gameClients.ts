// What each game's client takes of ours: which of our screens go over it, and which of a player profile's settings mean
// something to it. By the game's folder; the settings window, the join's commands and the game screen all ask here.
import type { GameMod } from "@nostalgia/protocol";

export type GameClient = {
  /** Our screens over the game: Counter-Strike's match (match/attach) or Half-Life's suit (halflife/attach). */
  hud: "match" | "suit";
  /** Which of a profile's crosshairs is the game's: its client draws Counter-Strike's, our HUD Half-Life's. */
  crosshair: "crosshair" | "suitCrosshair";
  /** Our HUD has the radar. */
  radar: boolean;
  /** The scoreboard shows the flags of players' countries. */
  flags: boolean;
  /** The weapon can be held in the left hand. */
  leftHand: boolean;
  /** Its client is cs16-client, with that one's settings for shadows, smoke, blood and the rest (setup/graphics). */
  effects: boolean;
  /** Our screens have the FPS counter and its keys. Without, the engine draws its own. */
  fpsCounter: boolean;
  /** Our screens have the roulette between rounds. */
  roulette: boolean;
};

export const GAME_CLIENTS: Readonly<Record<GameMod, GameClient>> = {
  cstrike: {
    hud: "match",
    crosshair: "crosshair",
    radar: true,
    flags: true,
    leftHand: true,
    effects: true,
    fpsCounter: true,
    roulette: true,
  },
  valve: {
    hud: "suit",
    crosshair: "suitCrosshair",
    radar: false,
    flags: false,
    leftHand: false,
    effects: false,
    fpsCounter: false,
    roulette: false,
  },
};
