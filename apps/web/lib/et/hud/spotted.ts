// What a side has spotted, for the map: the server's command entnfo, and the class of each enemy in it, which our engine
// tells right after (web_spotted). Places come at a 128th of their size.
import type { ClassName } from "./classes";
import { classOf } from "./classes";
import { headingOf } from "./numbers";

export type SpottedKind =
  | "player"
  | "wounded"
  | "disguised"
  | "carrier"
  | "build"
  | "destroy"
  | "post"
  | "mine"
  | "vehicle"
  | "brokenVehicle"
  | "marker";

export interface Spotted {
  team: number;
  kind: SpottedKind;
  x: number;
  y: number;
  /** Only maps with floors have it. */
  z: number | null;
  heading: number | null;
  /** By kind: the player's number, the entity's, the index of the place, or whose mine. */
  data: number;
  /** An enemy's, as far as the game shows it. */
  cls: ClassName | null;
}

const SCALE = 128;
/** ME_*: the word of its kind, and whether it says where it looks. */
const KINDS: Readonly<Record<number, { kind: SpottedKind; looks: boolean }>> = {
  0: { kind: "player", looks: true },
  1: { kind: "wounded", looks: true },
  2: { kind: "disguised", looks: true },
  3: { kind: "carrier", looks: true },
  4: { kind: "build", looks: false },
  5: { kind: "destroy", looks: false },
  6: { kind: "post", looks: false },
  7: { kind: "mine", looks: true },
  8: { kind: "vehicle", looks: false },
  9: { kind: "brokenVehicle", looks: false },
  10: { kind: "marker", looks: false },
};

/**
 * The entries of `entnfo <Axis' count> <Allies' count> …`: first those the Axis know, then the Allies'. `layers`: the map
 * has floors, and each entry a height. A command that isn't whole gives what could be read.
 */
export function readSpotted(numbers: readonly number[], layers: boolean): Spotted[] {
  const [axis = 0, allies = 0] = numbers;
  const found: Spotted[] = [];
  let at = 2;
  for (let i = 0; i < axis + allies && at < numbers.length; i++) {
    const shape = KINDS[numbers[at]!];
    if (!shape) break;
    const size = 4 + (layers ? 1 : 0) + (shape.looks ? 1 : 0);
    if (at + size > numbers.length) break;
    const rest = numbers.slice(at + 1, at + size);
    const [x, y] = rest as [number, number];
    found.push({
      team: i < axis ? 1 : 2,
      kind: shape.kind,
      x: x * SCALE,
      y: y * SCALE,
      z: layers ? rest[2]! * SCALE : null,
      heading: shape.looks ? headingOf(rest.at(-2)! * 10) : null,
      data: rest.at(-1)!,
      cls: null,
    });
    at += size;
  }
  return found;
}

/** The same with the classes from `web_spotted <player> <class> …`. */
export function withClasses(list: readonly Spotted[], numbers: readonly number[]): Spotted[] {
  const classes = new Map<number, ClassName | null>();
  for (let i = 0; i + 1 < numbers.length; i += 2) classes.set(numbers[i]!, classOf(numbers[i + 1]!));
  return list.map((entry) =>
    isPlayer(entry.kind) && classes.has(entry.data) ? { ...entry, cls: classes.get(entry.data)! } : entry,
  );
}

export const isPlayer = (kind: SpottedKind): boolean =>
  kind === "player" || kind === "wounded" || kind === "disguised" || kind === "carrier";
