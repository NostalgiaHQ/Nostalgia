// The suits of Capture the Flag's teams. Half-Life takes a team's name for its players' model (apps/server's
// games/hldm/modes.ts), and has no model called blue or red. The one it draws instead has no texture that takes a
// colour, so both teams looked the same. Its own `helmet` is the same suit with one that does, and every player has it
// already: it stands in for both, and the colours the server gives a player (nostalgia_ctf.sma) show on it.
import { FLAG_TEAMS } from "./flags";

const SUIT = /^valve\/models\/player\/helmet\/helmet\.mdl$/i;

/** Every path a downloaded game file goes to in the engine's folder: its own, and for the suit the teams' too. */
export const placesOf = (path: string): string[] =>
  SUIT.test(path) ? [path, ...FLAG_TEAMS.map((team) => `valve/models/player/${team}/${team}.mdl`)] : [path];
