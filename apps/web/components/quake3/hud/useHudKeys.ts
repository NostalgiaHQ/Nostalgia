// The HUD's own keys: Tab holds the scoreboard open, T says something to everyone and Y to the team.
import { useEffect, useState } from "react";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { HudLink } from "@/lib/quake3/hud/link";
import type { ChatAudience } from "@/lib/shared/chatBox";
import { type ChatBox, useChatBox } from "../../game/overlay/useChatBox";

type Keys = {
  link: HudLink;
  /** The Esc menu is open: what was being typed goes. */
  paused: boolean;
  team: boolean;
  /** The match is over, and its scoreboard stays. */
  over: boolean;
  emotes: EmoteMode | null;
  onTyping: (typing: boolean) => void;
  onResume: () => void;
};
export type ChatKeys = ChatBox<ChatAudience>;

export function useHudKeys({ link, paused, team, over, emotes, onTyping, onResume }: Keys): {
  chat: ChatKeys;
  /** The scoreboard shows. */
  board: boolean;
} {
  const [tab, setTab] = useState(false);
  const chat = useChatBox(link.say, paused, onResume, emotes);
  const typing = chat.chat !== null;
  const board = tab || over;

  useEffect(() => onTyping(typing), [typing, onTyping]);
  useEffect(() => {
    link.board(board && !paused);
    return () => link.board(false);
  }, [link, board, paused]);

  // On the window before the engine, which would show scores of its own and type at the top of the picture.
  const { open, onKey } = chat;
  useEffect(() => {
    if (paused) {
      setTab(false);
      return;
    }
    const keys = (e: KeyboardEvent) => {
      if (onKey(e)) return;
      if (e.code === "Tab") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setTab(e.type !== "keyup");
      } else if (
        e.type === "keydown" &&
        (e.code === "KeyT" || e.code === "KeyY") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) open(team && e.code === "KeyY" ? "team" : "all");
      }
    };
    const away = () => setTab(false);
    const kinds = ["keydown", "keypress", "keyup"] as const;
    for (const kind of kinds) window.addEventListener(kind, keys, { capture: true });
    window.addEventListener("blur", away);
    return () => {
      for (const kind of kinds) window.removeEventListener(kind, keys, { capture: true });
      window.removeEventListener("blur", away);
    };
  }, [paused, onKey, open, team]);

  return { chat, board };
}
