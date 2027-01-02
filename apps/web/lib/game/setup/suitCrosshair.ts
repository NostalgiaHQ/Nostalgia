// How Half-Life's crosshair looks (design/half-life-crosshair.html, option C). The game has no settings for its own
// crosshairs, so our HUD draws one in their place (lib/game/halflife/crosshair.ts). Pure.
import * as z from "zod";

/** Each weapon's own shape, as the game has them, or one for them all. */
export const SUIT_SHAPES = [
  { id: "weapon", name: "By weapon" },
  { id: "cross", name: "Cross" },
  { id: "crossdot", name: "Cross and dot" },
  { id: "dot", name: "Dot" },
  { id: "circle", name: "Circle" },
] as const;
export type SuitShape = (typeof SUIT_SHAPES)[number]["id"];

/** Amber is the suit's own. */
export const SUIT_COLOURS = [
  { id: "amber", name: "Amber", rgb: [255, 182, 46] },
  { id: "green", name: "Green", rgb: [50, 250, 50] },
  { id: "lightblue", name: "Light blue", rgb: [50, 250, 250] },
  { id: "white", name: "White", rgb: [255, 255, 255] },
  { id: "yellow", name: "Yellow", rgb: [250, 250, 50] },
  { id: "red", name: "Red", rgb: [250, 50, 50] },
] as const;
export type SuitColour = (typeof SUIT_COLOURS)[number]["id"];

export const SUIT_SIZES = [
  { id: "small", name: "Small" },
  { id: "medium", name: "Medium" },
  { id: "large", name: "Large" },
] as const;
export type SuitSize = (typeof SUIT_SIZES)[number]["id"];

const oneOf = <T extends string>(choices: readonly { id: T }[]) => z.enum(choices.map((c) => c.id) as [T, ...T[]]);

export const SuitCrosshair = z.object({
  shape: oneOf<SuitShape>(SUIT_SHAPES),
  colour: oneOf<SuitColour>(SUIT_COLOURS),
  size: oneOf<SuitSize>(SUIT_SIZES),
  /** A dark edge, which keeps it visible on bright walls. */
  edge: z.boolean(),
  translucent: z.boolean(),
  /** With the crowbar and what is thrown or laid too, for which the game has none. */
  bare: z.boolean(),
});
export type SuitCrosshair = z.infer<typeof SuitCrosshair>;

export const DEFAULT_SUIT_CROSSHAIR: SuitCrosshair = {
  shape: "weapon",
  colour: "amber",
  size: "medium",
  edge: true,
  translucent: false,
  bare: true,
};

const nameIn = <T extends string>(choices: readonly { id: T; name: string }[], id: T): string =>
  choices.find((c) => c.id === id)!.name;

export const suitColour = (id: SuitColour): string => `rgb(${SUIT_COLOURS.find((c) => c.id === id)!.rgb.join(" ")})`;

/** "By weapon, amber". */
export const suitCrosshairSummary = (c: SuitCrosshair): string =>
  `${nameIn(SUIT_SHAPES, c.shape)}, ${nameIn(SUIT_COLOURS, c.colour).toLowerCase()}`;
