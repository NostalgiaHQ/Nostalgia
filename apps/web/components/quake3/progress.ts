// The words of the loading card: how much of the game files has come, how fast, and how long is left. Pure, so it is
// unit tested.
import type { SessionView, Step } from "@/lib/quake3/session";

/** Megabytes as the card shows them, with one decimal while that says something. */
export function megabytes(bytes: number): string {
  const size = bytes / 1_000_000;
  return size >= 100 ? size.toFixed(0) : size.toFixed(1);
}

export type Speed = { at: number; bytes: number; perSecond: number };

/**
 * The download's speed after `bytes` had come at `now` (ms), leaning on the last few seconds so the time left doesn't
 * jump about. It is looked at twice a second at most.
 */
export function speedAt(last: Speed | null, bytes: number, now: number): Speed {
  if (!last || bytes < last.bytes) return { at: now, bytes, perSecond: 0 };
  const seconds = (now - last.at) / 1000;
  if (seconds < 0.5) return last;
  const current = (bytes - last.bytes) / seconds;
  return { at: now, bytes, perSecond: last.perSecond ? last.perSecond * 0.7 + current * 0.3 : current };
}

/** The time left, in words, or '' while it isn't known. */
export function timeLeft(bytes: number, perSecond: number): string {
  if (!(perSecond > 0)) return "";
  const seconds = Math.max(1, Math.ceil(bytes / perSecond));
  return seconds < 90 ? `about ${seconds} s left` : `about ${Math.round(seconds / 60)} min left`;
}

const ORDER: readonly Step[] = ["engine", "files", "map", "join", "playing"];

export type StepState = "done" | "now" | "next";
export const stepState = (step: Step, now: Step): StepState => {
  const by = ORDER.indexOf(step) - ORDER.indexOf(now);
  return by < 0 ? "done" : by === 0 ? "now" : "next";
};

/** The share of the wait that is over, 0 to 1. A download is most of it; without one the map is. */
export function waited({ step, files }: Pick<SessionView, "step" | "files">): number {
  const downloads = !files || files.download > 0;
  const packs = files && files.total ? files.received / files.total : 0;
  if (step === "engine" || step === "files") return downloads ? 0.02 + packs * 0.83 : 0.2 + packs * 0.2;
  if (step === "map") return downloads ? 0.88 : 0.6;
  return step === "join" ? 0.96 : 1;
}
