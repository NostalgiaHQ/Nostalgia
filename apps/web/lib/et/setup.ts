// What a player chooses before an Enemy Territory game, and may change during it: their name, how many pixels the engine
// draws, the view, the mouse and the sound, and what they last joined as. Kept in the browser. Pure, so it is unit
// tested.
import { guestNick } from "@nostalgia/protocol";
import * as z from "zod";
import { type Range, snap } from "../game/setup/picture";
import { nameInGame } from "../shared/gameName";
import { keep, readKept } from "../shared/keptSetup";
import { PICTURE_SIZES } from "../shared/pictureSize";
import { CLASS_NAMES, SIDES } from "./hud/classes";

/** `cg_fov`: how wide the view is, in degrees. The game takes 75 to 160. */
export const FIELD_OF_VIEW: Range = { min: 75, max: 120, step: 5, start: 90 };
/** The game's `sensitivity`, which starts at 5. */
export const SENSITIVITY: Range = { min: 0.5, max: 15, step: 0.5, start: 5 };
/** `s_volume`, in percent. */
export const VOLUME: Range = { min: 0, max: 100, step: 5, start: 60 };

/** The longest name the server takes (MAX_NETNAME, with the end of the text). */
export const NAME_LENGTH = 35;

/** A name as the game takes it, or null when nothing is left of it. Colours (^1, and here also ^a) are fine. */
export const gameName = (text: string): string | null => nameInGame(text, NAME_LENGTH, /\^[^^]/g);

const onStep = (range: Range) => z.number().transform((value) => snap(range, value));

/** What the player joined as: the weapons by the game's numbers, 0 for the class's own. */
const Joined = z.object({
  side: z.enum([...SIDES, "watch"]),
  cls: z.enum(CLASS_NAMES),
  first: z.number().int().min(0).max(63),
  second: z.number().int().min(0).max(63),
});
export type Joined = z.infer<typeof Joined>;

export const EtSetup = z.object({
  name: z.string().transform((text, context) => {
    const name = gameName(text);
    if (name) return name;
    context.addIssue({ code: "custom", message: "No name" });
    return z.NEVER;
  }),
  size: z.enum(PICTURE_SIZES),
  /** The own weapon in the picture. */
  weapon: z.boolean(),
  fieldOfView: onStep(FIELD_OF_VIEW),
  sensitivity: onStep(SENSITIVITY),
  /** The mouse pushed forward looks down. */
  inverted: z.boolean(),
  volume: onStep(VOLUME),
  /** Emoticons in our HUD's chat show as pictures (packages/theme/src/emotes). */
  emotes: z.boolean(),
  /** The frames a second, beside the round map. */
  fps: z.boolean(),
  /** What they last joined as, to start from the next time. */
  joined: Joined.nullable(),
});
export type EtSetup = z.infer<typeof EtSetup>;

/** Where a new player starts: 1080p, as sharp as most screens show and far lighter to draw than a Retina screen's own. */
export const startSetup = (random: () => number = Math.random): EtSetup => ({
  name: guestNick(random),
  size: "1080",
  weapon: true,
  fieldOfView: FIELD_OF_VIEW.start,
  sensitivity: SENSITIVITY.start,
  inverted: false,
  volume: VOLUME.start,
  emotes: true,
  fps: false,
  joined: null,
});

export const SETUP_KEY = "nostalgia.et.setup";

/** The setup kept in `storage`. A part that is missing or can't be read starts over, and the rest stays. */
export const readSetup = (storage: Pick<Storage, "getItem"> | null, random?: () => number): EtSetup =>
  readKept(storage, SETUP_KEY, EtSetup.shape, startSetup(random));

/** Keeps the setup. Without storage, or with it full, it lasts until the page closes. */
export const keepSetup = (storage: Pick<Storage, "setItem"> | null, setup: EtSetup): void =>
  keep(storage, SETUP_KEY, setup);
