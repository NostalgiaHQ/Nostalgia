// The line under the crosshair: what the use key does here, and how far building, arming or defusing is.
import type { Sign } from "./art";
import { type ClassName, classOf } from "./classes";
import type { Match } from "./match";
import { isOver, isWaiting, isWatcher } from "./numbers";
import type { PromptView } from "./view";
import { TOOL_BANKS, WP } from "./weapons";

/** The game keeps a hint so long after one looked away. */
const STAYS_MS = 250;
/** Work goes on while the value rose so lately: the server adds to it twenty times a second. */
const WORKS_MS = 400;
/** hintValue of what is done. */
const FULL = 1000;

type Action = PromptView["action"];
interface Hint {
  sign: Sign;
  text: string;
  hint?: string;
  action: Action;
  bank?: number;
}
const press = (sign: Sign, text: string, hint = ""): Hint => ({ sign, text, hint, action: "use" });
const only = (sign: Sign, text: string, hint = ""): Hint => ({ sign, text, hint, action: null });
/** What needs a tool that isn't in the hand: the hint says which, and the digit that takes it. */
const take = (sign: Sign, text: string, tool: "pliers" | "dynamite" | "syringe"): Hint => ({
  ...only(sign, text, `Take the ${tool}`),
  bank: TOOL_BANKS[WP[tool]],
});

/** HINT_*. */
const HINT = {
  build: 38,
  disarm: 39,
  revive: 40,
  dynamite: 41,
  constructible: 42,
  uniform: 43,
  mine: 44,
};
/** What a player works at for a while. The others' value is the health of something that breaks. */
const WORK: ReadonlySet<number> = new Set([HINT.build, HINT.disarm, HINT.constructible, HINT.uniform, HINT.mine]);
const USE_IT = press("build", "Use it");
const HINTS: Readonly<Record<number, Hint>> = {
  3: USE_IT,
  4: press("door", "Open the door"),
  5: press("door", "Open the door"),
  6: only("lock", "The door is locked"),
  7: only("lock", "The door is locked"),
  8: press("gun", "Take the machine gun"),
  9: only("breach", "It breaks"),
  10: only("dynamite", "Dynamite breaks it"),
  11: press("build", "Take the chair"),
  13: only("medkit", "Health"),
  15: only("disguise", "Stab from behind"),
  16: only("run", "Climb"),
  17: press("build", "Press the button"),
  18: only("run", "Water"),
  25: press("lightweapons", "Take the weapon"),
  26: only("ammo", "Ammunition"),
  28: only("documents", "Take it"),
  29: only("documents", "Take it"),
  45: only("tank", "Explosives break it"),
  46: only("satchel", "A satchel breaks it"),
  // A weapon on the ground of which the own side has as many as the server allows.
  48: only("lock", "Your side has enough of these"),
  // The server doesn't say what is used there: the original shows its plain hand.
  49: USE_IT,
  // Dynamite, right after a medic got the player up: they can neither arm nor defuse it until they stand.
  51: only("lock", "Not while you get up"),
};

/** What the hints for work say depends on who one is, what is in the hand, and whether one is at it. */
function working(hint: number, cls: ClassName | null, held: number, works: boolean): Hint | null {
  const engineer = cls === "engineer";
  const pliers = (rest: string, work: string, without: Hint): Hint =>
    held === WP.pliers
      ? { sign: "pliers", text: works ? work : rest, hint: works ? "Keep holding" : "Hold", action: "attack" }
      : without;
  switch (hint) {
    case HINT.build:
    case HINT.constructible:
      if (!engineer) return only("engineer", "An engineer can build here");
      return pliers("Build it", "Building", take("build", "Something can be built here", "pliers"));
    case HINT.disarm:
      if (!engineer) return only("engineer", "An engineer can defuse it");
      return pliers("Arm or defuse it", "At work with the pliers", take("pliers", "Arm or defuse it", "pliers"));
    case HINT.mine:
      if (!engineer) return only("mine", "A mine");
      return pliers("Arm or defuse the mine", "At work with the pliers", take("mine", "A mine", "pliers"));
    case HINT.dynamite:
      return engineer
        ? held === WP.dynamite
          ? { sign: "dynamite", text: "Put the dynamite here", action: "attack" }
          : take("dynamite", "Dynamite breaks it", "dynamite")
        : only("dynamite", "An engineer can blow it up");
    case HINT.revive:
      if (cls !== "medic") return only("syringe", "They are wounded", "A medic can get them up");
      return held === WP.syringe
        ? { sign: "syringe", text: "Get them back up", action: "attack" }
        : take("syringe", "They are wounded", "syringe");
    case HINT.uniform:
      return press("disguise", works ? "Taking the uniform" : "Take the uniform", works ? "Keep holding" : "Hold");
    default:
      return null;
  }
}

/**
 * The server leaves the value over 0 when nobody works: armed dynamite has a little of it, and what is half built keeps
 * its share. So it is the player's own work only while it rises, and for all but a uniform only with the pliers in hand.
 */
const isAtWork = ({ time, worked }: Match, hint: number, held: number): boolean =>
  WORK.has(hint) && time - worked < WORKS_MS && (hint === HINT.uniform || held === WP.pliers);

export function promptView(state: Match): PromptView | null {
  const n = state.numbers;
  if (!n || isOver(n) || isWatcher(n) || isWaiting(n) || n.health <= 0) return null;
  if (n.hint < 3 || n.hintAge > STAYS_MS) return null;
  // For a moment the engine tells the hint of what the player has just finished.
  if (WORK.has(n.hint) && n.hintValue >= FULL)
    return { sign: "tick", text: "Done", hint: "", action: null, bank: null, shows: "ring" };
  const works = isAtWork(state, n.hint, n.weapon);
  const hint = working(n.hint, classOf(n.class), n.weapon, works) ?? HINTS[n.hint];
  if (!hint) return null;
  return {
    sign: hint.sign,
    text: hint.text,
    hint: hint.hint ?? "",
    action: hint.action,
    bank: hint.bank ?? null,
    shows: works ? "ring" : n.hintValue > 0 ? "bar" : null,
  };
}
