"use client";

// The end of a match over the game, with all that one does there: looks at the players, says something, votes, and is ready.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { Hud } from "@/lib/et/hud/link";
import { type Match, ownSide } from "@/lib/et/hud/match";
import { END_READY } from "@/lib/et/hud/orders";
import { steady } from "@/lib/et/hud/parts";
import { hearerOf, hearersFor } from "@/lib/et/hud/saying";
import { derived } from "@/lib/et/hud/source";
import { allTalk } from "@/lib/et/hud/talk";
import { useSource } from "@/lib/et/hud/useSource";
import { PAGE_KEYS } from "@/lib/et/keys";
import { nameAt } from "@/lib/et/menus/keys";
import type { EndPart } from "@/lib/et/menus/tables";
import { useChatBox } from "../../game/overlay/useChatBox";
import { SayBox } from "../hud/SayBox";
import { useHudKeys } from "../hud/useHudKeys";
import { VoiceMenu } from "./CallMenus";
import { End } from "./End";
import { useMenuKeys } from "./useMenuKeys";

interface Props {
  hud: Hud;
  /** The set of emoticons the chat shows as pictures; null: they stay as they are typed. */
  emotes: EmoteMode | null;
  /** The part that shows first where they take turns. */
  start?: EndPart;
  /** The Esc menu is over it: it hears no keys, and what was being typed goes. */
  covered?: boolean;
  /** The chat box has the keyboard, or gives it back. */
  onTyping?: (typing: boolean) => void;
}
const VOICE = nameAt(PAGE_KEYS.voice);
const nothing = () => {};
const plays = (state: Match) => ownSide(state) !== null;

/** Draws nothing until the match is over. */
export function EndMenu(props: Props) {
  return useSource(props.hud.parts.end) && <Over {...props} />;
}

function Over({ hud, emotes, start, covered = false, onTyping = nothing }: Props) {
  const view = useSource(hud.parts.end);
  const still = useMemo(() => steady(hud.match), [hud]);
  const talk = useSource(useMemo(() => derived(still, allTalk), [still]));
  const side = useSource(useMemo(() => derived(still, plays), [still]));
  const team = useSource(hud.parts.fireteam) !== null;
  const [voice, setVoice] = useState(false);

  // The chat box is the HUD's, which is away now.
  const hearers = useMemo(() => hearersFor(side, team), [side, team]);
  const say = useCallback((order: string) => hud.send([order]), [hud]);
  const chat = useChatBox(say, covered, nothing, emotes, hearers);
  const typing = chat.chat !== null;
  useEffect(() => {
    onTyping(typing);
    return () => onTyping(false);
  }, [typing, onTyping]);
  useHudKeys(
    hud,
    !covered,
    chat,
    useCallback((code: string) => hearerOf(code, hearers), [hearers]),
  );
  useMenuKeys((key) => {
    if (key !== VOICE || voice || chat.chat) return false;
    setVoice(true);
    return true;
  });

  if (!view) return null;
  return (
    <>
      <End
        view={view}
        talk={talk}
        emotes={emotes}
        start={start}
        onLook={hud.look}
        onReady={() => hud.send([END_READY])}
        onSay={(to) => chat.open(hearers.all.includes(to) ? to : hearers.all.at(-1)!)}
        onVoice={() => setVoice(true)}
      >
        {chat.chat && <SayBox saying={{ box: chat.chat, onText: chat.type }} emotes={emotes} />}
      </End>
      {voice && <VoiceMenu hud={hud} solid onClose={() => setVoice(false)} />}
    </>
  );
}
