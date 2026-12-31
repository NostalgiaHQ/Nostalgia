// The small list while one waits for the next start: which of its rows a key opens. The choices in them are those of
// joining (joining.ts).
import type { JoinStep } from "../hud/view";
import { PAGE_KEYS } from "../keys";
import { nameAt } from "./keys";

export type WaitRow = Exclude<JoinStep, "side">;
export const WAIT_ROWS = ["class", "weapon", "start"] as const satisfies readonly WaitRow[];

/** The keys drawn at the rows (KeyboardEvent.code). */
export const ROW_KEYS: Readonly<Record<WaitRow, string>> = {
  class: PAGE_KEYS.class,
  weapon: PAGE_KEYS.class,
  start: PAGE_KEYS.start,
};
const [ARMS, START, ALL] = [PAGE_KEYS.class, PAGE_KEYS.start, PAGE_KEYS.join].map(nameAt);

/** The row that is open after a key: P opens the class, then the weapon, then shuts it; I the start. Undefined: no key of the list. */
function rowAfter(key: string, open: WaitRow | null): WaitRow | null | undefined {
  if (key === ARMS) return open === "class" ? "weapon" : open === "weapon" ? null : "class";
  if (key === START) return open === "start" ? null : "start";
  return undefined;
}

/** What a key does in the list. taken: nothing, and nobody else hears it. Null: it is not the list's. */
export type WaitAct = { does: "open"; row: WaitRow | null } | { does: "all" | "pick" | "taken" } | null;

/** `repeat`: the key is held, and one press does one thing. */
export function waitAct(key: string, repeat: boolean, open: WaitRow | null): WaitAct {
  const row = rowAfter(key, open);
  const act: WaitAct =
    row !== undefined
      ? { does: "open", row }
      : key === ALL
        ? { does: "all" }
        : open && /^\d$/.test(key)
          ? { does: "pick" }
          : null;
  return act && repeat ? { does: "taken" } : act;
}
