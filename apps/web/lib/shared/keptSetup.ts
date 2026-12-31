// A player's setup in this browser's storage. A part that is missing or can't be read starts over, and the rest stays, so
// a new setting never costs the player their others. Pure, so it is unit tested.
import type { z } from "zod";

type Shape<Setup> = { [Part in keyof Setup]: z.ZodType<Setup[Part]> };

/** The setup kept at `key`, each part read as `shape` says or else taken from `start`. */
export function readKept<Setup extends object>(
  storage: Pick<Storage, "getItem"> | null,
  key: string,
  shape: Shape<Setup>,
  start: Setup,
): Setup {
  let kept: unknown;
  try {
    kept = JSON.parse(storage?.getItem(key) ?? "null");
  } catch {
    // Refused storage, or not ours.
  }
  if (!kept || typeof kept !== "object") return start;
  const setup = { ...start };
  for (const part of Object.keys(shape) as (keyof Setup)[]) {
    const read = shape[part].safeParse((kept as Partial<Record<keyof Setup, unknown>>)[part]);
    if (read.success) setup[part] = read.data;
  }
  return setup;
}

/** Keeps the setup. Without storage, or with it full, it lasts until the page closes. */
export function keep(storage: Pick<Storage, "setItem"> | null, key: string, setup: object): void {
  try {
    storage?.setItem(key, JSON.stringify(setup));
  } catch {
    // Nothing to tell the player: the choice still holds for this game.
  }
}
