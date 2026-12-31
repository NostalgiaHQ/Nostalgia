// Who or what is under the crosshair. The engine tells only what the player may know: an enemy in a uniform is the one
// they pass for.
import { classOf, otherSide } from "./classes";
import { CS } from "./config";
import { type Match, ownSide, playerOf } from "./match";
import { type HudNumbers, isOver } from "./numbers";
import { rankView } from "./pieces";
import { plain, readInfo } from "./text";
import type { TargetView } from "./view";
import { placeSign } from "./steps";
import { weaponOf } from "./weapons";

/** The name fades so long after one looked away. */
const FADES_MS = 250;
/** How much of the name is left. */
export const lookOf = ({ targetKind, targetAge }: HudNumbers): number =>
  targetKind === 0 ? 0 : Math.min(1, Math.max(0, 1 - targetAge / FADES_MS));
const KIND = { friend: 1, spy: 2, vehicle: 3, building: 4, explosive: 5 } as const;

/** The server names vehicles and buildings by their entity's number. */
const entityName = (state: Match, index: number, entity: number): string =>
  plain(readInfo(state.strings.get(index) ?? "")[String(entity)] ?? "");

export function targetView(state: Match): TargetView | null {
  const n = state.numbers;
  if (!n || isOver(n) || lookOf(n) === 0) return null;
  const share = n.targetMax > 0 ? Math.min(1, Math.max(0, n.targetHealth / n.targetMax)) : null;
  const base = { cls: null, rank: null, side: null, health: share, points: null };
  const player = playerOf(state, n.targetClient);
  switch (n.targetKind) {
    case KIND.friend: {
      const cls = classOf(n.targetClass) ?? player?.cls ?? null;
      const side = player?.team === 1 ? "axis" : player?.team === 2 ? "allies" : null;
      return {
        ...base,
        kind: "friend",
        name: player?.name ?? "",
        sign: cls ?? "team",
        cls,
        rank: player?.rank === null || !player ? null : rankView(player.rank, side),
        side,
        points: n.targetMax > 0 ? Math.max(0, n.targetHealth) : null,
      };
    }
    case KIND.spy: {
      const own = ownSide(state);
      const side = own && otherSide(own);
      return { ...base, kind: "spy", name: "An enemy in disguise", sign: "disguise", side, health: null };
    }
    case KIND.vehicle: {
      const name = entityName(state, CS.movers, n.targetEntity) || "Vehicle";
      return { ...base, kind: "vehicle", name, sign: /truck/i.test(name) ? "truck" : "tank" };
    }
    case KIND.building: {
      const name = entityName(state, CS.buildings, n.targetEntity) || "Building";
      return {
        ...base,
        kind: "building",
        name,
        sign: placeSign(name, { post: false, cabinet: false, build: true, destroy: false }),
      };
    }
    case KIND.explosive: {
      const weapon = weaponOf(n.targetClass).name || "Explosive";
      return {
        ...base,
        kind: "explosive",
        name: player ? `${player.name}: ${weapon.toLowerCase()}` : weapon,
        sign: n.targetClass === 26 ? "mine" : n.targetClass === 27 ? "satchel" : "dynamite",
        health: null,
      };
    }
    default:
      return null;
  }
}
