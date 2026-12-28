// The rounds of Last Man Standing (design/half-life-last-man.html): how far this one is, who is still in it and who won
// the last. The mode's plugin sends them as numbers (apps/server/native/plugins/nostalgia_lastman.sma). Pure, so each
// rule is tested.

/** StatusValue slots. Players come as bits, 16 to a slot, so `playing` and `alive` take two each. */
export const ROUND_SLOTS = { phase: 140, tenths: 141, playing: 142, alive: 144, winner: 146 } as const;

/** In the plugin's order. `leak` is the end of a long round, when radiation hurts everyone left. */
export const PHASES = ["waiting", "countdown", "live", "leak", "over"] as const;
export type Phase = (typeof PHASES)[number];

export type Round = {
  phase: Phase;
  /** When the phase began, on the page's clock. */
  since: number;
  /** How long the round, or the countdown to it, had gone on when the server last said, and when that was. */
  tenths: number;
  heard: number;
  /** Who plays this round, or the one counted down to, and who is still alive in it: a bit each, player 1 the lowest. */
  playing: number;
  alive: number;
  /** Who won the round that is over; 0 for nobody. */
  winner: number;
};

const START: Round = { phase: "waiting", since: 0, tenths: 0, heard: 0, playing: 0, alive: 0, winner: 0 };

/** The seconds a countdown takes, and those the leak is announced for. */
export const COUNTDOWN_SECONDS = 3;
export const LEAK_SAID_MS = 5000;

/** `bits` with the 16 of its lower or upper half replaced by those of a short. */
const withHalf = (bits: number, upper: boolean, short: number): number =>
  upper ? (bits & 0xffff) | (short << 16) : (bits & ~0xffff) | (short & 0xffff);

/** Takes in one of the plugin's numbers. The same round when it says nothing new, or isn't about rounds. */
export function withRound(round: Round | null, slot: number, value: number, now: number): Round | null {
  const was = round ?? START;
  switch (slot) {
    case ROUND_SLOTS.phase: {
      const phase = PHASES[value];
      return !phase || (round && phase === was.phase) ? round : { ...was, phase, since: now };
    }
    case ROUND_SLOTS.tenths:
      return { ...was, tenths: value, heard: now };
    case ROUND_SLOTS.winner:
      return { ...was, winner: value };
    case ROUND_SLOTS.playing:
    case ROUND_SLOTS.playing + 1:
      return { ...was, playing: withHalf(was.playing, slot > ROUND_SLOTS.playing, value) };
    case ROUND_SLOTS.alive:
    case ROUND_SLOTS.alive + 1:
      return { ...was, alive: withHalf(was.alive, slot > ROUND_SLOTS.alive, value) };
    default:
      return round;
  }
}

const has = (bits: number, player: number): boolean => ((bits >>> (player - 1)) & 1) === 1;

/** Players 1 to 32 who are in the round, each with whether they are still alive. */
export const lampsOf = ({ playing, alive }: Pick<Round, "playing" | "alive">): { player: number; alive: boolean }[] =>
  Array.from({ length: 32 }, (_, i) => i + 1)
    .filter((player) => has(playing, player))
    .map((player) => ({ player, alive: has(alive, player) }));

/** Whether a player fell in this round. */
export const isOut = (round: Round | null, player: number): boolean =>
  round !== null && has(round.playing, player) && !has(round.alive, player);

/** The seconds the clock shows: the round's own, which stand still once it is over. Null before one begins. */
export function roundSeconds({ phase, tenths, heard }: Round, now: number): number | null {
  if (phase === "waiting" || phase === "countdown") return null;
  const gone = phase === "over" ? 0 : Math.max(0, now - heard);
  return Math.floor((tenths * 100 + gone) / 1000);
}

/** What the middle of the screen says about the round: a big line and a small one under it. */
export type Said = { title: string; text?: string; warn?: boolean };

export type RoundWords = {
  me: number | null;
  nameOf: (player: number) => string | undefined;
  winsOf: (player: number) => number;
  /** The wins that take the match; 0 for no limit. */
  limit: number;
};

export function roundSays(round: Round, now: number, { me, nameOf, winsOf, limit }: RoundWords): Said | null {
  const { phase, winner, since, tenths, heard } = round;
  switch (phase) {
    case "waiting":
      return { title: "Waiting for another player" };
    case "countdown": {
      const left = COUNTDOWN_SECONDS - (tenths * 100 + now - heard) / 1000;
      return { title: String(Math.max(1, Math.ceil(left))), text: `${lampsOf(round).length} players in this round` };
    }
    case "live":
      return null;
    case "leak":
      return now - since < LEAK_SAID_MS
        ? { title: "Radiation leak", text: "Everyone loses health until one is left", warn: true }
        : null;
    case "over": {
      if (!winner) return { title: "Nobody is left standing" };
      const wins = winsOf(winner);
      const title =
        winner === me ? "You are the last one standing" : `${nameOf(winner) ?? "Someone"} is the last one standing`;
      return { title, text: `${wins} ${wins === 1 ? "win" : "wins"}${limit > 0 ? `, first to ${limit}` : ""}` };
    }
  }
}
