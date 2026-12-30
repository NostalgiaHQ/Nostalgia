// What the page asks our build of Half-Life's client (tools/goldsrc-client/native/halflife/nostalgia.cpp): to leave the parts
// of the HUD the page draws, and for the numbers no message carries. A client without these functions keeps its own HUD.
import { type EngineRuntime, heap, symbol } from "../engine/runtime";

/** What Nostalgia_ReadHud's integers are, in its order. */
const FIELDS = [
  "selecting",
  "weaponBits",
  "hidden",
  "intermission",
  "teamplay",
  "secondsLeft",
  "fragLimit",
  "observing",
  "watched",
] as const;

export type HudNumbers = {
  /** The weapon the open weapon list is on, -1 when it is on an empty slot, 0 while the list is closed. */
  selecting: number;
  /** The weapons carried, one bit per weapon id. */
  weaponBits: number;
  /** The parts of the HUD the server hides (HIDE). */
  hidden: number;
  /** The match is over and the map about to change. */
  intermission: boolean;
  teamplay: boolean;
  /** Until the time limit; null without one. */
  secondsLeft: number | null;
  /** Frags that win; 0 without a limit. */
  fragLimit: number;
  /** The camera's mode while spectating; 0 while playing. */
  observing: number;
  /** The player the camera is on, 0 for none. */
  watched: number;
};

/** Bits of `hidden`, as the game has them (HIDEHUD_*). */
export const HIDE = { weapons: 1, flashlight: 2, all: 4, health: 8 } as const;

export const NO_NUMBERS: HudNumbers = {
  selecting: 0,
  weaponBits: 0,
  hidden: 0,
  intermission: false,
  teamplay: false,
  secondsLeft: null,
  fragLimit: 0,
  observing: 0,
  watched: 0,
};

/** Reads the integers at `at`. Pure, so it is tested on a made-up memory. */
export function readNumbers(bytes: Uint8Array, at: number): HudNumbers {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const raw = Object.fromEntries(FIELDS.map((name, i) => [name, view.getInt32(at + i * 4, true)])) as Record<
    (typeof FIELDS)[number],
    number
  >;
  return {
    ...raw,
    intermission: raw.intermission !== 0,
    teamplay: raw.teamplay !== 0,
    secondsLeft: raw.secondsLeft < 0 ? null : raw.secondsLeft,
  };
}

export type SuitClient = {
  /** Has the game stop drawing what the page draws. */
  take(): void;
  read(): HudNumbers;
  /** Milliseconds until the tau cannon can fire, 0 when it can. */
  cannonWait(): number;
};

/** Undefined for a client that isn't our build. */
export function suitClient(rt: EngineRuntime): SuitClient | undefined {
  const of = (name: string) => {
    const at = symbol(rt, name);
    return at ? (rt.table.get(at) as (() => number) | null) : null;
  };
  const take = of("Nostalgia_TakeHud");
  const read = of("Nostalgia_ReadHud");
  const cannonWait = of("Nostalgia_CannonWait");
  if (!take || !read) return undefined;
  return {
    take: () => void take(),
    read: () => {
      const at = read();
      return readNumbers(heap(rt), at);
    },
    cannonWait: () => cannonWait?.() ?? 0,
  };
}
