// What to do with an objective, in a word or two, and what that means for somebody of a class. Our own words: the map's
// own say what it is about.
import type { Sign } from "./art";
import type { ClassName } from "./classes";

/** What a side does at a place. */
export type Deed = "blowUp" | "build" | "defend" | "attack" | "escort" | "stop" | "repair" | "take" | "none";

export const VERBS: Readonly<Record<Deed, string>> = {
  blowUp: "Blow up",
  build: "Build",
  defend: "Defend",
  attack: "Attack",
  escort: "Escort",
  stop: "Stop",
  repair: "Repair",
  take: "Take",
  none: "",
};

const STEPS: Readonly<Record<Deed, Readonly<Record<ClassName, string>>>> = {
  blowUp: {
    engineer: "Put dynamite at it, then arm it with the pliers.",
    covertops: "Scout the way for an engineer: only dynamite breaks it.",
    soldier: "Clear the way for an engineer, who blows it up with dynamite.",
    medic: "Stay with an engineer, who blows it up with dynamite.",
    fieldops: "Give an engineer ammunition and cover: they blow it up with dynamite.",
  },
  build: {
    engineer: "Build it with the pliers.",
    covertops: "Cover an engineer while they build it.",
    soldier: "Cover an engineer while they build it.",
    medic: "Stay with an engineer while they build it.",
    fieldops: "Cover an engineer while they build it.",
  },
  defend: {
    engineer: "Keep their engineers away, lay mines, and defuse dynamite with the pliers.",
    covertops: "Find those who come in a uniform of your side.",
    soldier: "Keep their engineers away from it.",
    medic: "Keep those who hold it on their feet.",
    fieldops: "Give those who hold it ammunition, and call strikes on those who come.",
  },
  attack: {
    engineer: "Go with your side and take it.",
    covertops: "Get behind them, then help to take it.",
    soldier: "Lead the way and take it.",
    medic: "Stay behind the first and keep them on their feet.",
    fieldops: "Call a strike on those who hold it, then go in.",
  },
  escort: {
    engineer: "Stay with it, and repair it when it stands still.",
    covertops: "Go ahead of it and find who waits there.",
    soldier: "Stay with it and keep them off.",
    medic: "Stay with it and with those who guard it.",
    fieldops: "Stay with it, and call strikes on what is ahead.",
  },
  stop: {
    engineer: "Break it with dynamite, mines or grenades.",
    covertops: "Break it with a satchel.",
    soldier: "Break it with rockets.",
    medic: "Stay with those who break it.",
    fieldops: "Break it with an airstrike or artillery.",
  },
  repair: {
    engineer: "Repair it with the pliers.",
    covertops: "Cover an engineer while they repair it.",
    soldier: "Cover an engineer while they repair it.",
    medic: "Stay with an engineer while they repair it.",
    fieldops: "Cover an engineer while they repair it.",
  },
  take: {
    engineer: "Take it and carry it to your side's place.",
    covertops: "Take it and carry it to your side's place.",
    soldier: "Take it and carry it to your side's place.",
    medic: "Take it, or stay with the one who carries it.",
    fieldops: "Take it, or cover the one who carries it.",
  },
  none: { soldier: "", medic: "", engineer: "", fieldops: "", covertops: "" },
};
const SATCHEL = "Put a satchel at it and set it off from a distance. Dynamite works too.";

/** The next step for a class; `satchel`: a satchel is enough there. */
export const stepFor = (deed: Deed, cls: ClassName, satchel = false): string =>
  deed === "blowUp" && satchel && cls === "covertops" ? SATCHEL : STEPS[deed][cls];

/** The sign of a place by what its name has in it; the names come in English from the game's own maps. */
const BY_NAME: readonly (readonly [RegExp, Sign])[] = [
  [/command post/i, "post"],
  [/cabinet/i, "medkit"],
  [/pump|generator|water/i, "pump"],
  [/\b(gun|guns|mg|cannon|battery|flak|railgun)\b/i, "gun"],
  [/truck|lorry/i, "truck"],
  [/tank\b/i, "tank"],
  [/gate|door|entrance/i, "door"],
  [/wall|barrier|barricade/i, "wall"],
  [/gold|crate|document|parts|radar|plans/i, "documents"],
  [/flag|bunker|city|villa|hut|beach|yard/i, "flag"],
];
export function placeSign(
  name: string,
  what: { post: boolean; cabinet: boolean; build: boolean; destroy: boolean; vehicle?: boolean },
): Sign {
  if (what.post) return "post";
  if (what.cabinet) return "medkit";
  const found = BY_NAME.find(([pattern]) => pattern.test(name));
  if (found) return found[1];
  if (what.vehicle) return "tank";
  return what.destroy ? "breach" : what.build ? "build" : "flag";
}
