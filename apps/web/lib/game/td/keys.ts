// The keys and mouse buttons of building in Tower Defence (design/tower-defence.html, B3, T2, H1 and M1). Pure, like
// match/keys.ts, which asks here on servers of this mode.
//
//   N, while there is time to build, takes the tablet in hand and puts it away; Q puts it away too
//   1 to 3, or to 6 where there are as many, or the wheel, pick a turret · click builds it · E upgrades the turret looked at, X sells it · R is ready
//   F, while we are told that we are stuck, gets us out; at any other time it stays the flashlight
//   Tab or right click brings the tablet up, and down again: the whole map from above, with a pointer on it
import type { Cell } from "@nostalgia/protocol/towerDefence";
import { digitOf } from "../../shared/keys";
import type { TdTurret } from "./feed";

export type TdKeys = {
  /** There is time to build, and we are alive. */
  building: boolean;
  tool: boolean;
  stuck: boolean;
  /** The tablet is up: the map from above fills the screen. */
  screen: boolean;
  /** How many of TURRET_KINDS the map has, from the first. */
  kinds: number;
  /** The turret picked, by its place in TURRET_KINDS. */
  pick: number;
  /** The square looked at, or on the map the one pointed at, and the turret on it. */
  target: Cell | null;
  turret: TdTurret | undefined;
};
export type TdStep = { commands?: string[]; pick?: number; screen?: boolean };

const picked = (pick: number): TdStep => ({ pick, commands: [`td_pick ${pick}`] });
const on = (command: string, cell: Cell | null): TdStep =>
  cell ? { commands: [`${command} ${cell[0]} ${cell[1]}`] } : {};

/** What a key does; null for one that isn't ours, which goes on to the rest of the game. */
export function tdKey(
  code: string,
  { building, tool, stuck, screen, kinds, pick, target, turret }: TdKeys,
): TdStep | null {
  if (stuck && code === "KeyF") return { commands: ["td_unstuck"] };
  if (!tool) return building && code === "KeyN" ? { screen: false, commands: ["td_tool 1", `td_pick ${pick}`] } : null;
  const digit = digitOf(code);
  if (digit !== null) return digit <= kinds ? picked(digit - 1) : {};
  switch (code) {
    case "KeyN":
    case "KeyQ":
      return { screen: false, commands: ["td_tool 0"] };
    case "KeyE":
      return turret ? on("td_upgrade", target) : {};
    case "KeyX":
      return turret?.mine ? on("td_sell", target) : {};
    case "KeyR":
      return { commands: ["td_ready"] };
    case "Tab":
      return { screen: !screen };
    case "Escape":
      return screen ? { screen: false } : null;
    default:
      return null;
  }
}

/** What a mouse button does with the tablet in hand. On the map a click on a turret upgrades it. */
export function tdMouse(button: number, { tool, screen, pick, target, turret }: TdKeys): TdStep | null {
  if (!tool) return null;
  if (button === 2) return { screen: !screen };
  if (button !== 0) return null;
  if (turret) return screen ? on("td_upgrade", target) : {};
  return target ? { commands: [`td_build ${pick} ${target[0]} ${target[1]}`] } : {};
}

/** The turret the wheel goes to, one step down the list or up. */
export function tdWheel(delta: number, { tool, kinds, pick }: Pick<TdKeys, "tool" | "kinds" | "pick">): TdStep | null {
  if (!tool || !delta) return null;
  return picked((pick + (delta > 0 ? 1 : kinds - 1)) % kinds);
}
