"use client";

// Joining over a match: holds the question and what is picked, asks the server for it, and stays open with its words where
// it refuses.
import { useCallback, useMemo, useState } from "react";
import { joinView } from "@/lib/et/hud/join";
import type { Hud } from "@/lib/et/hud/link";
import type { Match } from "@/lib/et/hud/match";
import { steady } from "@/lib/et/hud/parts";
import { useSource, useView } from "@/lib/et/hud/useSource";
import type { JoinStep, Picks } from "@/lib/et/hud/view";
import { afterPick, beginJoin } from "@/lib/et/menus/joining";
import { Join } from "./Join";
import { useWish } from "./useWish";

interface Choice {
  step: JoinStep;
  picks: Picks;
  /** What the server said to the last wish. */
  said: string;
}

interface Props {
  hud: Hud;
  /** Where to begin; without it with what one has. */
  start?: Choice;
  /** One watches because they chose to, and may go on with it. */
  watches?: boolean;
  /** The server took it, or there was nothing new: back to the match. */
  onDone: (picks: Picks) => void;
  /** Shut without a change. */
  onClose: () => void;
}
export function JoinMenu({ hud, start, watches = false, onDone, onClose }: Props) {
  const still = useMemo(() => steady(hud.match), [hud]);
  const [{ step, picks, said }, setChoice] = useState<Choice>(() => start ?? { ...beginJoin(still.get()), said: "" });
  const floors = useSource(hud.parts.floors);
  const view = useView(
    still,
    useCallback((state: Match) => joinView(state, step, picks, said), [step, picks, said]),
  );
  const wish = useWish(hud, (answer, asked) => {
    if (answer.is === "done") onDone(asked);
    else setChoice((before) => ({ ...before, said: answer.said }));
  });
  return (
    <Join
      view={view}
      floors={floors}
      waits={wish.picks !== null}
      onPick={(pick) => setChoice({ ...afterPick(still.get(), step, view.picks, pick), said: "" })}
      onStep={(next) => setChoice((before) => ({ ...before, step: next }))}
      onJoin={() => {
        if (!wish.ask(view.picks)) onDone(view.picks);
      }}
      onClose={view.on || watches ? onClose : null}
    />
  );
}
