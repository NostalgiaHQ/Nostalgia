// The rules a match is read by. Quake III Arena's are in match.ts; a game on its engine brings its own, built on them
// (lib/openarena/hud/match.ts). Pure.
import { type HudState, initialHud, ownHud, wantsScores, withCommand, withConfig, withDeath, withSnap } from "./match";
import type { Snap } from "./snap";

export type HudGame<S extends HudState> = {
  initial(): S;
  config(state: S, index: number, text: string): S;
  snap(state: S, snap: Snap, now: number): S;
  death(state: S, means: number, victim: number, by: number, now: number): S;
  command(state: S, line: string, now: number): S;
  /** Whether the mode has a HUD of ours. */
  ours(state: S): boolean;
  /** Whether the list of scores has to be asked for. */
  wantsScores(state: S): boolean;
};

export const QUAKE3: HudGame<HudState> = {
  initial: initialHud,
  config: withConfig,
  snap: withSnap,
  death: withDeath,
  command: withCommand,
  ours: ownHud,
  wantsScores,
};
