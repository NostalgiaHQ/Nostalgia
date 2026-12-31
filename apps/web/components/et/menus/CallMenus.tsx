"use client";

// The voice menu (V), the fireteam's (Z) and the votes over a match: which list is open, and what a row sends.
import { useCallback, useMemo, useState } from "react";
import type { Hud } from "@/lib/et/hud/link";
import type { Match } from "@/lib/et/hud/match";
import { steady } from "@/lib/et/hud/parts";
import { teamView } from "@/lib/et/hud/team";
import { useView } from "@/lib/et/hud/useSource";
import type { ListView } from "@/lib/et/hud/view";
import { votesView } from "@/lib/et/hud/votes";
import { isVoiceList, voiceView } from "@/lib/et/hud/voice";
import { CallList } from "./CallList";

interface Props {
  hud: Hud;
  /** The list that is open first. */
  start?: string;
  onClose: () => void;
  solid?: boolean;
}

const voiceList = (state: Match, list: string): ListView => voiceView(state, isVoiceList(list) ? list : "groups");

export const VoiceMenu = ({ start = "groups", ...props }: Props) => <Lists {...props} start={start} make={voiceList} />;
/** Without a fireteam it offers to make one, or to ask to join another's. */
export const TeamMenu = ({ start = "calls", ...props }: Props) => <Lists {...props} start={start} make={teamView} />;
/** Shut again with Escape. */
export const VoteMenu = ({ start = "calls", ...props }: Props) => <Lists {...props} start={start} make={votesView} />;

type ListsProps = Props & { start: string } & { make: (state: Match, list: string) => ListView };
function Lists({ hud, start, onClose, solid, make }: ListsProps) {
  const [list, setList] = useState(start);
  const still = useMemo(() => steady(hud.match), [hud]);
  const view = useView(
    still,
    useCallback((state: Match) => make(state, list), [make, list]),
  );
  return (
    <CallList
      view={view}
      onRow={({ act }) => {
        if (act.is === "open") setList(act.list);
        else if (act.is === "send") {
          hud.send(act.orders);
          onClose();
        }
      }}
      onBack={() => (view.back === null ? onClose() : setList(view.back))}
      onClose={onClose}
      solid={solid}
    />
  );
}
