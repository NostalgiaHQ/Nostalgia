// What a key is called where the page draws one. The keys go by their place on the keyboard, so what is printed there
// depends on the layout: the key of the fireteam is Z here, W in France and Y in Germany. Chrome and Edge tell the page;
// in another browser a key has the name it has on an English keyboard. Pure, so it is unit tested.
import { KEYS } from "./keys";

/** What is on each key, by its KeyboardEvent.code (navigator.keyboard.getLayoutMap). */
export type Layout = Pick<ReadonlyMap<string, string>, "get">;

const NAMES: Readonly<Record<string, string>> = {
  Escape: "Esc",
  CapsLock: "Caps Lock",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ArrowLeft: "←",
  ArrowRight: "→",
  Mouse0: "Left button",
  Mouse2: "Right button",
  WheelDown: "Wheel down",
  WheelUp: "Wheel up",
  NumpadAdd: "Num +",
  NumpadSubtract: "Num −",
};
/** A letter or a sign a keyboard with Latin letters may have. Another alphabet's keys have the English ones beside theirs. */
const PRINTED = /^[!-~\u00a1-\u024f]$/;

/** As it is on the key: ß stays one letter. */
const large = (sign: string): string => (sign.toUpperCase().length === 1 ? sign.toUpperCase() : sign);

export function keyName(code: string, layout: Layout | null = null): string {
  const known = NAMES[code];
  if (known) return known;
  const pad = /^Numpad(\d)$/.exec(code)?.[1];
  if (pad) return `Num ${pad}`;
  const name = KEYS[code]?.[1] ?? code;
  if (name.length > 1) return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  // Digits stay: a French keyboard has them on the same keys, above what they type.
  const printed = /\d/.test(name) ? undefined : layout?.get(code);
  return large(printed && PRINTED.test(printed) ? printed : name);
}
