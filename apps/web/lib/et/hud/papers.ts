// What there is to carry on a map (papers, gold) and that somebody has taken: a sign for each side's while it is away.
import { type Match, ownSide } from "./match";
import { isOver } from "./numbers";
import { count } from "./pieces";
import type { Side } from "./classes";
import type { PapersView } from "./view";

/** Of flagBits, by whose they were. */
const AWAY: Readonly<Record<Side, number>> = { axis: 1, allies: 2 };

export function papersView(state: Match): readonly PapersView[] {
  const n = state.numbers;
  const own = ownSide(state);
  if (!n || !own || isOver(n)) return [];
  const carried: Readonly<Record<Side, number>> = { axis: n.redFlags, allies: n.blueFlags };
  return (["axis", "allies"] as const)
    .filter((whose) => (n.flagBits & AWAY[whose]) !== 0)
    .map((whose): PapersView => {
      const number = Math.max(0, carried[whose]);
      // Only the other side can take them.
      const by = number === 0 ? "nobody" : whose === own ? "enemies" : "mates";
      const what = number > 1 ? `${count(number, "load")} of papers` : "the papers";
      return {
        key: whose,
        with: by,
        count: number,
        text:
          by === "nobody"
            ? "The papers lie on the ground"
            : by === "mates"
              ? `Your side has ${what}`
              : `The enemy has ${what}`,
      };
    });
}
