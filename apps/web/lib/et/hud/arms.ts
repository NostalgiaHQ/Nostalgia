// The lower right corner: the weapon with its rounds, the hand grenades and the charge. And what stands in the middle
// of the picture.
import type { Sign } from "./art";
import { type ClassName, classOf } from "./classes";
import { type Match, playerOf } from "./match";
import { isOver, isWatcher } from "./numbers";
import { charged, holds, throughOther, weaponView } from "./pieces";
import type { ArmsView, CrosshairView } from "./view";
import { isHeavy, isShapeless, WP } from "./weapons";

/** What a class's charge is for: the sign when it is enough, and before. */
const CHARGE: Readonly<Record<ClassName, readonly [Sign, Sign]>> = {
  soldier: ["heavyweapons", "heavyweapons"],
  medic: ["medkit", "medkit"],
  engineer: ["dynamite", "dynamiteOff"],
  fieldops: ["airstrike", "airstrike"],
  covertops: ["satchel", "satchel"],
};
/** Below this share of a clip the rounds are low. */
const LOW = 0.25;

export function armsView(state: Match): ArmsView | null {
  const n = state.numbers;
  if (!n || isOver(n)) return null;
  const other = throughOther(n);
  if ((isWatcher(n) && !other) || (n.health <= 0 && !other) || !n.weapon) return null;
  const cls = other ? playerOf(state, n.client)?.cls : classOf(n.class);
  const weapon = weaponView(n.weapon);
  const has = holds(n, WP.grenadeAxis) || holds(n, WP.grenadeAllies);
  const inHand = n.weapon === WP.grenadeAxis || n.weapon === WP.grenadeAllies;
  // The held weapon takes charge: the sign is its own. Else it is what the class has it for.
  const own = state.map?.charging.has(n.weapon) && isShapeless(weapon.art) ? weapon.art : null;
  const [sign, waits] = own ? (own === "dynamite" ? CHARGE.engineer : ([own, own] as const)) : CHARGE[cls ?? "soldier"];
  return {
    weapon,
    clip: n.clip < 0 ? null : n.clip,
    clipMax: n.clipMax < Math.max(n.clip, 0) ? null : n.clipMax,
    reserve: n.reserve < 0 ? null : n.reserve,
    other: n.akimboClip < 0 ? null : n.akimboClip,
    low: !inHand && n.clip >= 0 && n.clipMax > 1 && n.clip <= n.clipMax * LOW,
    grenades: has
      ? { count: other && !inHand ? null : state.grenades, art: holds(n, WP.grenadeAxis) ? "stick" : "grenade" }
      : null,
    charge: cls ? { ready: n.charge >= n.chargeCost && charged(n, n.weapon), sign, waits } : null,
    hot: n.heat > 0 || (isHeavy(n.weapon) && weapon.art === "mg"),
    cooking: n.grenadeLeft > 0,
  };
}

export function crosshairView(state: Match): CrosshairView {
  const n = state.numbers;
  const none: CrosshairView = { kind: "none", friend: false, cannot: false };
  if (!n || isOver(n)) return none;
  // Another's sight is drawn too: it is what they see.
  const friend = n.noShoot === 1;
  const kind = n.zoom === 1 ? "scope" : n.zoom === 2 ? "binoculars" : n.crosshairShown === 2 ? "mortar" : null;
  if (kind) return { kind, friend, cannot: n.noShoot === 2 };
  return n.crosshairShown === 1 ? { kind: "cross", friend, cannot: n.noShoot === 2 } : none;
}
