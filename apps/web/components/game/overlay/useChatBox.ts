"use client";

// Our chat box's life over a running game (lib/game/match/chatBox): Y or U opens it, it has the keyboard while open,
// Enter says the line, and the Esc menu drops it.
import { useCallback, useEffect, useRef, useState } from "react";
import { type ChatAudience, chatBoxKey, sayCommand } from "@/lib/game/match/chatBox";

type Draft = { audience: ChatAudience; text: string };

export function useChatBox(command: (text: string) => void, paused: boolean, onResume: () => void) {
  // The key handler reads the box through a ref, ahead of the next render.
  const [chat, setChat] = useState<Draft | null>(null);
  const chatRef = useRef(chat);
  const calls = useRef({ command, onResume });
  calls.current = { command, onResume };

  const show = useCallback((next: Draft | null) => {
    const was = chatRef.current;
    chatRef.current = next;
    setChat(next);
    if (was && !next) calls.current.onResume();
  }, []);

  const open = useCallback((audience: ChatAudience) => show({ audience, text: "" }), [show]);
  const type = useCallback((text: string) => chatRef.current && show({ ...chatRef.current, text }), [show]);

  /** A key event while the box is open is the box's; false when it is closed. */
  const onKey = useCallback(
    (e: KeyboardEvent): boolean => {
      const box = chatRef.current;
      if (!box) return false;
      // Key ups go on to the game, so a key held as the box opened is let go; the rest type in the box.
      if (e.type === "keyup") return true;
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return true;
      // While an input method composes a word, its Enter picks the word.
      const action = e.isComposing ? "type" : chatBoxKey(e.code);
      if (action === "type") return true;
      e.preventDefault();
      if (e.repeat) return true;
      if (action === "switch") {
        show({ ...box, audience: box.audience === "all" ? "team" : "all" });
        return true;
      }
      const say = action === "send" ? sayCommand(box.text, box.audience) : null;
      if (say) calls.current.command(say);
      show(null);
      return true;
    },
    [show],
  );

  // The Esc menu drops the line being typed; the menu has the keyboard.
  useEffect(() => {
    if (!paused || !chatRef.current) return;
    chatRef.current = null;
    setChat(null);
  }, [paused]);

  return { chat, open, type, onKey };
}
