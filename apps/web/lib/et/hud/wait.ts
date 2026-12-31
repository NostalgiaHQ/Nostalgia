// Away from the fight: one waits for the reinforcements and sees a mate's game, or only watches.
import { classOf, type Side } from "./classes";
import { type Match, ownSide, playerOf } from "./match";
import { GAME, isOver, isWaiting, isWatcher } from "./numbers";
import { throughOther, weaponView, whoView } from "./pieces";
import type { WaitView, WatchView } from "./view";

/** Where one comes back: the place asked for, and whether the enemy has it now. */
export function startNow(state: Match, side: Side): { name: string; lost: boolean; id: number } {
  const chosen = state.start?.chosen ?? 0;
  const real = state.start?.real ?? 0;
  const of = (id: number) => state.starts.find((start) => start.id === id && start.side === side && !start.closed);
  const wish = of(chosen);
  if (wish) return { name: wish.name, lost: false, id: wish.id };
  const now = of(real);
  return { name: now?.name ?? "The game picks", lost: chosen > 0, id: now?.id ?? 0 };
}

export function waitView(state: Match): WaitView | null {
  const n = state.numbers;
  if (!n || isOver(n) || isWatcher(n) || !isWaiting(n)) return null;
  const side = ownSide(state)!;
  const lives = n.livesLeft < 0 ? null : n.livesLeft;
  const early = n.gameState !== GAME.playing;
  const wave = side === "axis" ? n.reinfAxis : n.reinfAllies;
  const { name, lost } = startNow(state, side);
  return {
    through: throughOther(n) ? whoView(state, n.client) : null,
    cls: throughOther(n) ? (playerOf(state, n.client)?.cls ?? null) : null,
    back: lives === 0 ? "never" : early ? "early" : "wave",
    left: early ? (n.warmupAt > n.time ? Math.ceil((n.warmupAt - n.time) / 1000) : null) : wave < 0 ? null : wave,
    lives,
    next: {
      side,
      cls: classOf(n.nextClass) ?? "soldier",
      first: weaponView(n.nextWeapon || n.mainWeapon),
      second: n.nextSecondWeapon || n.secondWeapon ? weaponView(n.nextSecondWeapon || n.secondWeapon) : null,
      start: name,
      lost,
    },
  };
}

export function watchView(state: Match): WatchView | null {
  const n = state.numbers;
  if (!n || isOver(n) || !isWatcher(n)) return null;
  const watchers = [...state.players.values()].filter(({ team }) => team !== 1 && team !== 2);
  return {
    through: throughOther(n) ? whoView(state, n.client) : null,
    cls: throughOther(n) ? (playerOf(state, n.client)?.cls ?? null) : null,
    others: watchers.filter(({ client }) => client !== n.self).length,
  };
}
