// What a player chooses before a game of OpenArena, and may change during it (design/openarena-play.html, B Select
// screen): Quake III Arena's choices, and who they are. Kept in the browser. Pure, so it is unit tested.
import * as z from "zod";
import { type Range, snap } from "../game/setup/picture";
import { Quake3Setup, startSetup as quakeStart } from "../quake3/setup";
import { keep, readKept } from "../shared/keptSetup";
import { CHARACTERS, isCharacter } from "./characters";

/** `cg_fov`, wider than Quake's page offers: the game takes it. */
export const FIELD_OF_VIEW: Range = { min: 80, max: 130, step: 1, start: 90 };
export const SENSITIVITY: Range = { min: 1, max: 15, step: 0.1, start: 5 };

const onStep = (range: Range) => z.number().transform((value) => snap(range, value));

export const OpenArenaSetup = Quake3Setup.extend({
  character: z.string().refine(isCharacter),
  fieldOfView: onStep(FIELD_OF_VIEW),
  sensitivity: onStep(SENSITIVITY),
});
export type OpenArenaSetup = z.infer<typeof OpenArenaSetup>;

/** Where a new player starts: as in Quake III Arena, and as anyone of the characters. */
export const startSetup = (random: () => number = Math.random): OpenArenaSetup => ({
  ...quakeStart(random),
  fieldOfView: FIELD_OF_VIEW.start,
  sensitivity: SENSITIVITY.start,
  character: (CHARACTERS[Math.floor(random() * CHARACTERS.length)] ?? CHARACTERS[0]).id,
});

export const SETUP_KEY = "nostalgia.openarena.setup";

export const readSetup = (storage: Pick<Storage, "getItem"> | null, random?: () => number): OpenArenaSetup =>
  readKept(storage, SETUP_KEY, OpenArenaSetup.shape, startSetup(random));

export const keepSetup = (storage: Pick<Storage, "setItem"> | null, setup: OpenArenaSetup): void =>
  keep(storage, SETUP_KEY, setup);
