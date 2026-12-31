"use client";

// Our chat box's life over a running game (lib/shared/chatBox): Y or U opens it, it has the keyboard while open,
// Enter says the line, and the Esc menu drops it. A ":" opens the row of emoticons over it (packages/theme/src/emotes/row.ts).
import { useCallback, useEffect, useRef, useState } from "react";
import { type ChatAudience, chatBoxKey, fitSay, HEARERS, type Hearers, nextHearer } from "@/lib/shared/chatBox";
import { emoteHints, type EmoteHints, moveMark, withEmote } from "@nostalgia/theme/src/emotes/row";
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";

const fits = (text: string) => fitSay(text) === text;

type Line = { text: string; caret: number };
type Draft<A> = Line & { audience: A; mark: number };

/** The row over the box: what it offers, and which one Tab puts in. */
export type EmoteRowState = EmoteHints & { mark: number };
export type OpenChatBox<A extends string = ChatAudience> = Line & { audience: A; row: EmoteRowState | null };

export interface ChatBox<A extends string> {
  /** Null: it is closed. */
  chat: OpenChatBox<A> | null;
  open: (audience: A, text?: string) => void;
  close: () => void;
  type: (text: string, caret: number) => void;
  onKey: (e: KeyboardEvent) => boolean;
}

/**
 * `emotes`: whose set the row offers, or null for a player who has emoticons off. `hearers`: who a line can go to, in a
 * game that has others than everyone and the team; the same object each time.
 */
export function useChatBox(
  command: (text: string) => void,
  paused: boolean,
  onResume: () => void,
  emotes: EmoteMode | null,
): ChatBox<ChatAudience>;
export function useChatBox<A extends string>(
  command: (text: string) => void,
  paused: boolean,
  onResume: () => void,
  emotes: EmoteMode | null,
  hearers: Hearers<A>,
): ChatBox<A>;
export function useChatBox<A extends string>(
  command: (text: string) => void,
  paused: boolean,
  onResume: () => void,
  emotes: EmoteMode | null,
  // Without it A is ChatAudience, as the first signature says.
  hearers: Hearers<A> = HEARERS as unknown as Hearers<A>,
): ChatBox<A> {
  // The key handler reads the box through a ref, ahead of the next render.
  const [draft, setDraft] = useState<Draft<A> | null>(null);
  const draftRef = useRef(draft);
  const calls = useRef({ command, onResume, emotes, hearers });
  calls.current = { command, onResume, emotes, hearers };

  const show = useCallback((next: Draft<A> | null) => {
    const was = draftRef.current;
    draftRef.current = next;
    setDraft(next);
    if (was && !next) calls.current.onResume();
  }, []);

  const open = useCallback((audience: A, text = "") => show({ audience, text, caret: text.length, mark: 0 }), [show]);
  const close = useCallback(() => show(null), [show]);
  /** The line and the caret as they are in the box now. */
  const type = useCallback(
    (text: string, caret: number) => {
      const box = draftRef.current;
      if (box && (box.text !== text || box.caret !== caret)) show({ ...box, text, caret, mark: 0 });
    },
    [show],
  );

  /** A key event while the box is open is the box's; false when it is closed. */
  const onKey = useCallback(
    (e: KeyboardEvent): boolean => {
      const box = draftRef.current;
      if (!box) return false;
      // Key ups go on to the game, so a key held as the box opened is let go; the rest type in the box.
      if (e.type === "keyup") return true;
      e.stopImmediatePropagation();
      if (e.type !== "keydown") return true;
      const hints = hintsOf(box, calls.current.emotes);
      // While an input method composes a word, its Enter picks the word.
      const held = e.shiftKey || e.ctrlKey || e.altKey || e.metaKey;
      const action = e.isComposing ? "type" : chatBoxKey(e.code, hints !== null, held);
      if (action === "type") return true;
      e.preventDefault();
      if (hints && (action === "next" || action === "back")) {
        show({ ...box, mark: moveMark(box.mark, action === "next" ? 1 : -1, hints.found.length) });
        return true;
      }
      if (e.repeat) return true;
      if (hints && action === "pick") {
        show({ ...box, ...withEmote(box.text, box.caret, hints, hints.found[box.mark]!, fits), mark: 0 });
        return true;
      }
      if (action === "switch") {
        show({ ...box, audience: nextHearer(calls.current.hearers, box.audience) });
        return true;
      }
      const say = action === "send" ? calls.current.hearers.say(box.text, box.audience) : null;
      if (say) calls.current.command(say);
      show(null);
      return true;
    },
    [show],
  );

  // The Esc menu drops the line being typed; the menu has the keyboard.
  useEffect(() => {
    if (!paused || !draftRef.current) return;
    draftRef.current = null;
    setDraft(null);
  }, [paused]);

  const hints = draft && hintsOf(draft, emotes);
  const chat: OpenChatBox<A> | null = draft && {
    audience: draft.audience,
    text: draft.text,
    caret: draft.caret,
    row: hints && { ...hints, mark: draft.mark },
  };
  return { chat, open, close, type, onKey };
}

const hintsOf = ({ text, caret }: Line, emotes: EmoteMode | null): EmoteHints | null =>
  emotes && emoteHints(text, caret, emotes);
