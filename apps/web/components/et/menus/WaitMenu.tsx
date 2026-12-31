"use client";

// The small list over a match while one waits for the next start. What is picked goes to the server at once.
import { useCallback, useMemo, useState } from "react";
import { joinView } from "@/lib/et/hud/join";
import { firstPicks } from "@/lib/et/hud/joinRules";
import type { Hud } from "@/lib/et/hud/link";
import type { Match } from "@/lib/et/hud/match";
import { steady } from "@/lib/et/hud/parts";
import { useSource, useView } from "@/lib/et/hud/useSource";
import type { Picks } from "@/lib/et/hud/view";
import { withPick } from "@/lib/et/menus/joining";
import type { WaitRow } from "@/lib/et/menus/waiting";
import { useWish } from "./useWish";
import { Wait } from "./Wait";

interface Props {
  hud: Hud;
  /** The row that is open at first. */
  start?: WaitRow | null;
  /** The server took a pick. */
  onChosen?: (picks: Picks) => void;
  /** Opens the whole of joining (JoinMenu). */
  onAll: () => void;
}
/** Draws nothing while one doesn't wait. */
export function WaitMenu({ hud, start = null, onChosen, onAll }: Props) {
  const still = useMemo(() => steady(hud.match), [hud]);
  const [open, setOpen] = useState<WaitRow | null>(start);
  const wait = useSource(hud.parts.wait);
  const wish = useWish(hud, (answer, picks) => {
    if (answer.is === "done") onChosen?.(picks);
  });
  const { picks } = wish;
  const choices = useView(
    still,
    useCallback((state: Match) => joinView(state, open ?? "class", picks ?? firstPicks(state)), [open, picks]),
  );
  if (!wait) return null;
  return (
    <Wait
      view={wait}
      choices={choices}
      open={open}
      onOpen={setOpen}
      onPick={(pick) => wish.ask(withPick(choices.picks, pick))}
      onAll={onAll}
    />
  );
}
