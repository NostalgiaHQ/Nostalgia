// The words of the wait: the first join, with the engine and the game's files, and the wait between two maps, which has a
// pack to fetch when the page couldn't know of the map. Pure, so it is unit tested.
import type { JoinView, Step } from "@/lib/shared/join";
import { megabytes, stepState, type StepState, waited } from "../shared/progress";

export type WaitStep = { step: Step; name: string; note?: string; state: StepState };
export type Wait = {
  title: string;
  /** "38.2 of 82 MB" while something downloads. */
  count: string | null;
  /** 0 to 100. */
  done: number;
  steps: WaitStep[];
  note: string;
};

/** `map` is null until the server has named the next one. */
export function waitOf(view: JoinView, server: string, map: string | null): Wait {
  const { step, files, played } = view;
  const downloading = (step === "files" || step === "engine") && files !== null && files.download > 0;
  const line = (at: Step, name: string, note?: string): WaitStep => ({
    step: at,
    name,
    state: stepState(at, step),
    ...(note && { note }),
  });
  const size = files && (files.download > 0 ? `${megabytes(files.total)} MB` : "on this device");
  const title = played
    ? downloading
      ? "Downloading the next map"
      : "Loading the next map"
    : downloading
      ? "Downloading the game"
      : `Joining ${server}`;
  return {
    title,
    count: downloading ? `${megabytes(files.received)} of ${megabytes(files.total)} MB` : null,
    done: Math.round((downloading ? files.received / files.total : waited(view)) * 100),
    steps: [
      ...(played ? [] : [line("engine", "Engine"), line("files", "Game files", size ?? undefined)]),
      ...(played && files ? [line("files", map ? `Files of ${map}` : "Map files", size ?? undefined)] : []),
      line("map", map ? `Map ${map}` : "Map"),
      line("join", `Join ${server}`),
    ],
    note: played
      ? "The match goes on when it has loaded."
      : files && !files.download
        ? "Nothing to download: the game files are already here."
        : "Kept on this device, so next time starts in seconds.",
  };
}
