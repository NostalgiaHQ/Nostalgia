// What sets OpenArena apart from Quake III Arena for the session that plays it (lib/quake3/session.ts): the player's
// character, a pack for each map, its own rules for the HUD, and the engine's settings.
import { joinCommands, viewCommands } from "../quake3/commands";
import { openGameSession, type Session, type SessionDeps, type SessionGame } from "../quake3/session";
import type { Box } from "../shared/pictureSize";
import { type ArenaState, OPENARENA } from "./hud/match";
import { MAP_PACKS } from "./maps";
import type { OpenArenaSetup } from "./setup";

/** The game reads one pair in the modes with teams, where it paints them in the team's colour, and the other elsewhere. */
const MODELS = ["model", "headmodel", "team_model", "team_headmodel"] as const;
export const characterCommands = ({ character }: Pick<OpenArenaSetup, "character">): string[] =>
  MODELS.map((name) => `set ${name} ${character}`);

export const OPENARENA_GAME: SessionGame<OpenArenaSetup, ArenaState> = {
  id: "openarena",
  hud: OPENARENA,
  // Before the rest, whose last command joins.
  join: (setup, box: Box, adminKey, serverPassword) => [
    ...characterCommands(setup),
    ...joinCommands(setup, box, adminKey, serverPassword),
  ],
  view: (setup, box) => [...characterCommands(setup), ...viewCommands(setup, box)],
  settings: [
    // Its effects call on a part of the renderer our engine doesn't have.
    ["cg_leiEnhancement", "0"],
    // Keeping surfaces in the graphics card's memory made frames stutter on its maps.
    ["r_vaoCache", "0"],
  ],
  maps: MAP_PACKS,
  // g_cmds.c. Quake III Arena says "map oa_dm3".
  votedMap: /^Change map to: (\S+)\?$/i,
};

export type OpenArenaSession = Session<OpenArenaSetup, ArenaState>;
export const openSession = (deps: SessionDeps<OpenArenaSetup>): OpenArenaSession =>
  openGameSession(OPENARENA_GAME, deps);
