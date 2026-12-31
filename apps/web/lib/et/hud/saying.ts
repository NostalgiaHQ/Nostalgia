// Who hears what one types: everyone, one's side, one's fireteam. T, Y and U open the box for each, as in the original.
import type { Hearers } from "../../shared/chatBox";
import { PAGE_KEYS } from "../keys";
import { sayOrder } from "./orders";
import type { Audience } from "./view";

const EVERYONE: Hearers<Audience> = { all: ["all"], say: sayOrder };
const SIDE: Hearers<Audience> = { all: ["all", "side"], say: sayOrder };
const FIRETEAM: Hearers<Audience> = { all: ["all", "side", "fireteam"], say: sayOrder };

/** `side`: one plays on a side. `fireteam`: and is in a fireteam. */
export const hearersFor = (side: boolean, fireteam: boolean): Hearers<Audience> =>
  fireteam ? FIRETEAM : side ? SIDE : EVERYONE;

/** Whom each key speaks to (KeyboardEvent.code). */
const KEYS: Readonly<Record<string, Audience>> = {
  [PAGE_KEYS.sayAll]: "all",
  [PAGE_KEYS.saySide]: "side",
  [PAGE_KEYS.sayFireteam]: "fireteam",
};
/** Whom a key opens the box for: with no fireteam its key speaks to the side. Null: another key. */
export function hearerOf(code: string, { all }: Hearers<Audience>): Audience | null {
  const wish = Object.hasOwn(KEYS, code) ? KEYS[code]! : null;
  return wish && (all.includes(wish) ? wish : all.at(-1)!);
}
