"use client";

import { useEffect, useState } from "react";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { VOTE_KICK_COMMAND, voteKickButton, type Voters } from "@/lib/game/match/voteKick";
import { KickIcon } from "./icons";
import css from "./Overlay.module.scss";

/**
 * Nostalgia Server's vote kick, above the spectator bar or, on Half-Life, the scoreboard's foot (lib/game/match/voteKick.ts): pressed, or K, while the server
 * allows it; otherwise it says why not, with a wait counting down.
 */
export function VoteKick({
  store,
  command,
  voters = "team",
}: {
  store: MatchStore;
  command: (text: string) => void;
  /** Who is asked: the player's team, or on Half-Life the whole server. */
  voters?: Voters;
}) {
  const voteKick = useMatch(store, (s) => s.voteKick);
  const [now, setNow] = useState(() => Date.now());
  const waiting = voteKick?.state === "wait";
  useEffect(() => {
    if (!waiting) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [waiting]);
  // A wait that came after the last tick counts from when it came.
  const button = voteKickButton(voteKick, Math.max(now, voteKick?.at ?? 0), voters);
  if (!button) return null;
  return (
    <button
      type="button"
      className={`${css.voteKick} ${button.ready ? css.voteKickReady : ""}`}
      disabled={!button.ready}
      onClick={() => command(VOTE_KICK_COMMAND)}
      aria-keyshortcuts="K"
      title={
        !button.ready
          ? `Vote kick: ${button.reason}`
          : voters === "team"
            ? "Ask your team to vote a teammate off (K)"
            : "Ask everyone to vote a player off (K)"
      }
    >
      <KickIcon />
      Vote kick{button.ready ? <kbd>K</kbd> : <small>{button.reason}</small>}
    </button>
  );
}
