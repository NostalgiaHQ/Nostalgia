// What a class and a weapon say about themselves, for joining and for the small list while one waits.
import type { Carried } from "@/lib/et/hud/classes";
import { count } from "@/lib/et/hud/pieces";
import type { ArmChoice, ClassChoice, WeaponView } from "@/lib/et/hud/view";
import { SignIcon } from "../Signs";
import { heightWithin, WeaponIcon } from "../Weapons";
import css from "./choices.module.scss";
import { Cell } from "./pieces";

/** Why something can't be picked, with a lock. */
export const Locked = ({ children }: { children: string }) => (
  <>
    <SignIcon sign="lock" size={13} className={css.lock} />
    {children}
  </>
);

/** The outline of a weapon, no wider than its card; two of them for one in each hand. */
export function Outline({ weapon, height, width }: { weapon: WeaponView; height: number; width: number }) {
  const hands = weapon.twice ? 2 : 1;
  const high = heightWithin(weapon.art, weapon.twice ? height * 0.85 : height, width / hands);
  return (
    <span className={css.outline}>
      {[1, 2].slice(0, hands).map((hand) => (
        <WeaponIcon key={hand} art={weapon.art} height={high} />
      ))}
    </span>
  );
}

/** "30 + 90 rounds", or "4 rockets". */
export function roundsOf({ clip, spare, comes }: ArmChoice): string {
  if (clip === null) return comes;
  return spare > 0 ? `${clip} + ${spare} rounds` : count(clip, "round");
}

/** How many mates play a class. */
export function matesOf({ players, locked }: ClassChoice): string {
  if (locked) return locked;
  return players === null ? "" : players === 0 ? "nobody" : count(players, "mate");
}

const carriedWords = (thing: Carried): string => ("word" in thing ? thing.word : count(thing.count, "grenade"));
export const Carries = ({ things }: { things: readonly Carried[] }) => (
  <ul className={css.carries}>
    {things.map((thing) => (
      <li key={thing.art}>
        <Cell art={thing.art} />
        {carriedWords(thing)}
      </li>
    ))}
  </ul>
);
