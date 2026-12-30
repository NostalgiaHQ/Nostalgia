// The crosshair our HUD draws in Half-Life, in place of the game's own: those are pictures 24 pixels wide, mostly loose
// dots, which today's screens lose, and the crowbar has none (design/half-life-crosshair.html, option C). Each shape is
// a line drawing, in the pixels of the game's pictures from the middle; a dot is a line of no length with a round end.
// Pure, so each rule is tested.
import type { SuitCrosshair, SuitShape, SuitSize } from "../setup/suitCrosshair";
import { timesCannon } from "./cannon";
import { HIDE } from "./client";
import type { Suit } from "./state";

const dot = (x: number, y: number) => `M${x} ${y}h0`;
const ticks = (from: number, to: number) => `M0 ${-from}V${-to}M0 ${from}V${to}M${-from} 0H${-to}M${from} 0H${to}`;
const ring = (r: number) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const slants = (from: number, to: number) =>
  [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]
    .map(([x, y]) => `M${from * x!} ${from * y!}L${to * x!} ${to * y!}`)
    .join("");
/** A ring open at the top, the bottom and the sides, by `gap` degrees each way. */
const brokenRing = (r: number, gap: number) => {
  const at = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${(r * Math.cos(angle)).toFixed(2)} ${(r * Math.sin(angle)).toFixed(2)}`;
  };
  return [0, 90, 180, 270].map((q) => `M${at(q + gap)}A${r} ${r} 0 0 1 ${at(q + 90 - gap)}`).join("");
};

const DOT = dot(0, 0);
const CROSS = ticks(3.5, 8.5);

/** The game's own shapes, each a little larger and in solid lines. */
const WEAPONS: Readonly<Record<string, string>> = {
  weapon_9mmhandgun: ticks(3.5, 6.5),
  weapon_357: ticks(2.5, 3.7),
  weapon_9mmar: DOT + ticks(8, 10),
  weapon_shotgun: ring(4.5),
  weapon_crossbow: `${DOT + dot(0, -3.5) + dot(0, 3.5)}M-10 0h2M10 0h-2`,
  weapon_rpg: `${ticks(2.5, 3.7)}M-2 -10h4M-2 10h4M-10 -2v4M10 -2v4`,
  weapon_gauss: DOT + brokenRing(9.5, 14),
  weapon_egon: ring(10),
  weapon_hornetgun: slants(4, 7),
};
/** Looking through a scope: the crossbow's has a line of marks to the sides. */
const ZOOMED: Readonly<Record<string, string>> = {
  weapon_357: DOT,
  weapon_crossbow:
    DOT +
    [-1, 1].map((side) => `M0 ${3 * side}V${5 * side}${dot(10 * side, 0)}`).join("") +
    [20, 30, 40, 50].map((x) => `M${-x} -1.5v3M${x} -1.5v3`).join(""),
};
/** What the game has no crosshair for: it is swung, thrown or laid. */
const BARE: ReadonlySet<string> = new Set([
  "weapon_crowbar",
  "weapon_handgrenade",
  "weapon_satchel",
  "weapon_tripmine",
  "weapon_snark",
]);
const SHAPES: Readonly<Record<Exclude<SuitShape, "weapon">, string>> = {
  cross: CROSS,
  crossdot: ticks(4, 8.5) + DOT,
  dot: DOT,
  circle: ring(6) + DOT,
};

/** One of the game's pixels in the HUD's units. */
const SCALES: Readonly<Record<SuitSize, number>> = { small: 1.35, medium: 1.9, large: 2.6 };

export type CrosshairDrawing = {
  path: string;
  /** The line's width, in the path's units. */
  line: number;
  /** How large to draw one of the path's units, in the HUD's. */
  scale: number;
};

/** The crosshair for a weapon, or null for none. `within` leaves room for Instagib's ring round it. */
export function crosshairFor(
  settings: SuitCrosshair,
  weapon: string,
  { zoomed = false, within = false }: { zoomed?: boolean; within?: boolean } = {},
): CrosshairDrawing | null {
  const name = weapon.toLowerCase();
  const bare = BARE.has(name);
  if (bare && !settings.bare) return null;
  const own = () => (zoomed ? ZOOMED[name] : undefined) ?? WEAPONS[name] ?? (bare ? DOT : CROSS);
  const path = settings.shape === "weapon" ? own() : SHAPES[settings.shape];
  return {
    path,
    // A dot alone is larger, or it would be as easy to lose as the game's.
    line: path === DOT ? 2.6 : 1.35,
    scale: Math.min(SCALES[settings.size], within ? SCALES.medium : Infinity),
  };
}

/** The game zooms by narrowing the view from its usual 90 degrees; 0 is the usual. */
export const isZoomed = ({ fov }: Pick<Suit, "fov">): boolean => fov > 0 && fov < 90;

/** The crosshair for the weapon in hand; null without one, or while the server hides the weapons. */
export function crosshairOf(settings: SuitCrosshair, suit: Suit): CrosshairDrawing | null {
  const weapon = suit.weapons[suit.active];
  if (!weapon || (suit.numbers.hidden & HIDE.weapons) !== 0) return null;
  return crosshairFor(settings, weapon.name, { zoomed: isZoomed(suit), within: timesCannon(suit) });
}
