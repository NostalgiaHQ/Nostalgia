// What a player chooses before a Quake III Arena game, and may change during it (design/quake3-play.html, option B):
// their name, how many pixels the engine draws, their weapon, the field of view and the mouse. Kept in the browser.
// Pure, so it is unit tested.
import { guestNick } from "@nostalgia/protocol";
import { z } from "zod";
import { type Range, snap } from "../game/setup/picture";

/** Heights the engine can draw at; "native" is every pixel the screen has. */
export const PICTURE_SIZES = ["720", "1080", "native"] as const;
export type PictureSize = (typeof PICTURE_SIZES)[number];

/** `cg_fov`: how wide the view is, in degrees. */
export const FIELD_OF_VIEW: Range = { min: 80, max: 120, step: 5, start: 90 };
/** The game's `sensitivity`, which starts at 5. */
export const SENSITIVITY: Range = { min: 1, max: 15, step: 0.5, start: 5 };

/** The longest name the game's scoreboard shows whole. */
export const NAME_LENGTH = 20;

/**
 * A name as the game takes it, or null when nothing is left of it. The game sends it between backslashes and the
 * console reads it between quotes, so neither can be in it; its fonts have only ASCII. Colours (^1) are fine.
 */
export function gameName(text: string): string | null {
  const name = text
    .replace(/[^\x20-\x7e]|[\\";%]/g, "")
    .replace(/ +/g, " ")
    .trim()
    .slice(0, NAME_LENGTH)
    .trim();
  return name.replace(/\^[0-9]/g, "") ? name : null;
}

const onStep = (range: Range) => z.number().transform((value) => snap(range, value));

export const Quake3Setup = z.object({
  name: z.string().transform((text, context) => {
    const name = gameName(text);
    if (name) return name;
    context.addIssue({ code: "custom", message: "No name" });
    return z.NEVER;
  }),
  size: z.enum(PICTURE_SIZES),
  weapon: z.boolean(),
  fieldOfView: onStep(FIELD_OF_VIEW),
  sensitivity: onStep(SENSITIVITY),
  /** Our HUD, where the mode has one, or the game's own. */
  hud: z.boolean(),
  /** Every weapon and its ammunition, always at the left of our HUD. */
  weaponList: z.boolean(),
  /** Emoticons in our HUD's chat show as pictures (packages/theme/src/emotes). */
  emotes: z.boolean(),
});
export type Quake3Setup = z.infer<typeof Quake3Setup>;

/** Where a new player starts: 1080p, as sharp as most screens show and far lighter to draw than a Retina screen's own. */
export const startSetup = (random: () => number = Math.random): Quake3Setup => ({
  name: guestNick(random),
  size: "1080",
  weapon: true,
  fieldOfView: FIELD_OF_VIEW.start,
  sensitivity: SENSITIVITY.start,
  hud: true,
  weaponList: true,
  emotes: true,
});

export const SETUP_KEY = "nostalgia.quake3.setup";

/** The setup kept in `storage`. A part that is missing or can't be read starts over, and the rest stays. */
export function readSetup(storage: Pick<Storage, "getItem"> | null, random?: () => number): Quake3Setup {
  const start = startSetup(random);
  let kept: unknown;
  try {
    kept = JSON.parse(storage?.getItem(SETUP_KEY) ?? "null");
  } catch {
    // Refused storage, or not ours.
  }
  if (!kept || typeof kept !== "object") return start;
  const { shape } = Quake3Setup;
  const part = <T>(schema: z.ZodType<T>, key: keyof Quake3Setup, fallback: T): T => {
    const read = schema.safeParse((kept as Record<string, unknown>)[key]);
    return read.success ? read.data : fallback;
  };
  return {
    name: part(shape.name, "name", start.name),
    size: part(shape.size, "size", start.size),
    weapon: part(shape.weapon, "weapon", start.weapon),
    fieldOfView: part(shape.fieldOfView, "fieldOfView", start.fieldOfView),
    sensitivity: part(shape.sensitivity, "sensitivity", start.sensitivity),
    hud: part(shape.hud, "hud", start.hud),
    weaponList: part(shape.weaponList, "weaponList", start.weaponList),
    emotes: part(shape.emotes, "emotes", start.emotes),
  };
}

/** Keeps the setup. Without storage, or with it full, it lasts until the page closes. */
export function keepSetup(storage: Pick<Storage, "setItem"> | null, setup: Quake3Setup): void {
  try {
    storage?.setItem(SETUP_KEY, JSON.stringify(setup));
  } catch {
    // Nothing to tell the player: the choice still holds for this game.
  }
}
