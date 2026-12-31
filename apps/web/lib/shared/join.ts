// The wait for an id Tech 3 game, as its session tells it and the loading card shows it.
import type { PackProgress } from "./packs";

/** What the player waits for now, in this order; then the game, and its end. */
export type Step = "engine" | "files" | "map" | "join" | "playing" | "ended";

export type JoinView = {
  step: Step;
  /** The packs' way here, once the server has listed them. */
  files: PackProgress | null;
  /** The game has shown since the join, so a wait now is for the next map. */
  played: boolean;
};
