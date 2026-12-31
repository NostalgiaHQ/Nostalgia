"use client";

// What one has asked the server for and it has not answered: sends the orders, watches the match for what came of them, and
// tells it once. What is asked for meanwhile takes the place of what was asked before.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { joinView } from "@/lib/et/hud/join";
import type { Hud } from "@/lib/et/hud/link";
import { steady } from "@/lib/et/hud/parts";
import type { Picks } from "@/lib/et/hud/view";
import { ANSWER_MS, type Answer, answerTo } from "@/lib/et/menus/joining";

interface Sent {
  picks: Picks;
  /** The key of the server's last line before. */
  since: number;
  at: number;
}
export interface Wish {
  /** What was sent and has no answer; null: nothing. */
  picks: Picks | null;
  /** Asks for it. False: the server has all of it already. */
  ask: (picks: Picks) => boolean;
}

/** `answered` hears what came of a wish: done, or refused with the server's words. */
export function useWish(hud: Hud, answered: (answer: Exclude<Answer, { is: "waits" }>, picks: Picks) => void): Wish {
  const still = useMemo(() => steady(hud.match), [hud]);
  const [sent, setSent] = useState<Sent | null>(null);
  const told = useRef(answered);
  told.current = answered;

  useEffect(() => {
    if (!sent) return;
    let done = false;
    const look = () => {
      if (done) return;
      const answer = answerTo(still.get(), sent.picks, sent.since, performance.now() - sent.at);
      if (answer.is === "waits") return;
      done = true;
      setSent(null);
      told.current(answer, sent.picks);
    };
    const stop = still.subscribe(look);
    const timer = setTimeout(look, ANSWER_MS + 50);
    return () => {
      done = true;
      stop();
      clearTimeout(timer);
    };
  }, [sent, still]);

  const ask = useCallback(
    (picks: Picks): boolean => {
      const state = still.get();
      const { orders } = joinView(state, "side", picks).go;
      if (orders.length === 0) return false;
      setSent({ picks, since: state.centre?.key ?? 0, at: performance.now() });
      hud.send(orders);
      return true;
    },
    [hud, still],
  );
  return { picks: sent?.picks ?? null, ask };
}
