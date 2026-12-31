// What the page asks our build of Day of Defeat's client (tools/goldsrc-client/native/dayofdefeat/nostalgia.cpp): to
// leave the parts of the HUD the page draws, and for what no message carries. A client without these functions keeps its
// own HUD.
import { type EngineRuntime, heap, readCString, symbol } from "../engine/runtime";

/** What Nostalgia_ReadHud's integers are, in its order. */
const FIELDS = [
  "stamina",
  "deployed",
  "stance",
  "weapon",
  "clip",
  "selecting",
  "weaponBits",
  "heat",
  "scoped",
  "crosshair",
  "aimedAt",
  "hidden",
  "intermission",
  "deadFlag",
  "observing",
  "watched",
  "cutscene",
  "team",
  "playerClass",
  "secondsLeft",
  "fov",
  "weaponBits2",
] as const;
type Field = (typeof FIELDS)[number];

type Flag = "scoped" | "intermission" | "cutscene";
export type FrontNumbers = Readonly<
  Record<Exclude<Field, Flag | "secondsLeft">, number> &
    Record<Flag, boolean> & {
      /** Until the map's time is up; null without a limit. */
      secondsLeft: number | null;
    }
>;

/** Bits of `hidden`, as the game has them (HIDEHUD_*). */
export const HIDE = { weapons: 1, all: 4, health: 8 } as const;

/** Whether a weapon is carried. The game keeps those numbered from 32 apart. */
export const carries = ({ weaponBits, weaponBits2 }: FrontNumbers, weapon: number): boolean =>
  ((weapon < 32 ? weaponBits >>> weapon : weaponBits2 >>> (weapon - 32)) & 1) === 1;

/** `deployed`: near something to rest a machine gun on, or resting it. */
export const DEPLOY = { spot: 1, down: 2 } as const;

export const NO_NUMBERS: FrontNumbers = {
  stamina: 100,
  deployed: 0,
  stance: 0,
  weapon: 0,
  clip: -1,
  selecting: 0,
  weaponBits: 0,
  heat: 0,
  scoped: false,
  crosshair: -1,
  aimedAt: -1,
  hidden: 0,
  intermission: false,
  deadFlag: 0,
  observing: 0,
  watched: 0,
  cutscene: false,
  team: 0,
  playerClass: 0,
  secondsLeft: null,
  fov: 90,
  weaponBits2: 0,
};

/** Reads the integers at `at`. Pure, so it is tested on a made-up memory. */
export function readNumbers(bytes: Uint8Array, at: number): FrontNumbers {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const raw = Object.fromEntries(FIELDS.map((name, i) => [name, view.getInt32(at + i * 4, true)])) as Record<
    Field,
    number
  >;
  return {
    ...raw,
    scoped: raw.scoped !== 0,
    intermission: raw.intermission !== 0,
    cutscene: raw.cutscene !== 0,
    secondsLeft: raw.secondsLeft < 0 ? null : raw.secondsLeft,
  };
}

const KINDS = ["player", "grenade", "charge", "marker"] as const;

export type Spot = { x: number; y: number; yaw: number };
export type MapItem = Spot & { kind: (typeof KINDS)[number]; id: number };
/** What our side's map shows now, in the world's units and degrees. */
export type MapView = {
  /** How the map's picture lies on the world: what is at its middle, how much it is enlarged, and whether it is turned. */
  picture: { x: number; y: number; zoom: number; rotated: boolean };
  us: Spot;
  items: readonly MapItem[];
};

const MAP_HEAD = 8;
const MAP_ITEM = 5;
const MAP_ITEMS = 64;

/** Reads the map's floats at `at`. Pure. */
export function readMap(bytes: Uint8Array, at: number): MapView {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const number = (i: number) => view.getFloat32(at + i * 4, true);
  const items: MapItem[] = [];
  for (let i = 0; i < Math.min(number(7), MAP_ITEMS); i++) {
    const from = MAP_HEAD + i * MAP_ITEM;
    const kind = KINDS[number(from) - 1];
    if (kind)
      items.push({ kind, id: number(from + 1), x: number(from + 2), y: number(from + 3), yaw: number(from + 4) });
  }
  return {
    picture: { x: number(0), y: number(1), zoom: number(2), rotated: number(3) !== 0 },
    us: { x: number(4), y: number(5), yaw: number(6) },
    items,
  };
}

/** A line for the chat: who said it (0 for the server), and the words. */
export type SaidLine = { player: number; text: string };

/** "<player> <words>", as the client hands lines over. */
export function readLine(raw: string): SaidLine | null {
  const match = /^(\d+) ([\s\S]*)$/.exec(raw);
  return match ? { player: Number(match[1]), text: match[2]! } : null;
}

/** The longest line the client keeps, and the longest map's entities we read. */
const LINE_BYTES = 512;
const ENTITY_BYTES = 4 * 1024 * 1024;

export type FrontClient = {
  /** Has the game stop drawing what the page draws. */
  take(): void;
  read(): FrontNumbers;
  map(): MapView;
  /** The running map's entities, as its maker wrote them. */
  entities(): string;
  /** The lines written since the last call, oldest first. */
  lines(): SaidLine[];
};

/** Undefined for a client that isn't our build. */
export function frontClient(rt: EngineRuntime): FrontClient | undefined {
  const of = (name: string) => {
    const at = symbol(rt, name);
    return at ? (rt.table.get(at) as (() => number) | null) : null;
  };
  const take = of("Nostalgia_TakeHud");
  const read = of("Nostalgia_ReadHud");
  const map = of("Nostalgia_ReadMap");
  const entities = of("Nostalgia_ReadEntities");
  const next = of("Nostalgia_NextLine");
  if (!take || !read || !map || !entities || !next) return undefined;
  // The call comes first: it can grow the memory, and the bytes are looked at after.
  const text = (call: () => number, most: number) => {
    const at = call();
    return at ? readCString(heap(rt), at, most) : null;
  };
  return {
    take: () => void take(),
    read() {
      const at = read();
      return readNumbers(heap(rt), at);
    },
    map() {
      const at = map();
      return readMap(heap(rt), at);
    },
    entities: () => text(entities, ENTITY_BYTES) ?? "",
    lines() {
      const lines: SaidLine[] = [];
      for (let raw = text(next, LINE_BYTES); raw !== null; raw = text(next, LINE_BYTES)) {
        const line = readLine(raw);
        if (line) lines.push(line);
      }
      return lines;
    },
  };
}
