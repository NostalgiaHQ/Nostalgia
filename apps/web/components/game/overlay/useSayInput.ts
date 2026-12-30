"use client";

// What every game's chat box asks of its input: it keeps the focus while it shows, tells where the caret is, and names
// the row of emoticons over it to screen readers.
import { type ComponentProps, useEffect, useId, useLayoutEffect, useRef } from "react";
import { fitSay } from "@/lib/shared/chatBox";
import { optionId } from "../emotes/EmoteRow";
import type { EmoteRowState } from "./useChatBox";

type Say = {
  text: string;
  caret: number;
  row: EmoteRowState | null;
  onText: (text: string, caret: number) => void;
  /** What of the typed text the game can take. */
  clean?: (text: string) => string;
};

export function useSayInput({ text, caret, row, onText, clean = fitSay }: Say) {
  const input = useRef<HTMLInputElement>(null);
  const rowId = useId();
  // The box keeps the focus while it shows, so a click on the game can't take the typing from it.
  const focus = () => input.current?.focus({ preventScroll: true });
  useEffect(focus, []);
  // A picked emoticon changes the text under the caret, which the browser then puts at the end.
  useLayoutEffect(() => {
    const el = input.current;
    if (el && el.selectionStart === el.selectionEnd && el.selectionEnd !== caret) el.setSelectionRange(caret, caret);
  }, [text, caret]);
  const props: ComponentProps<"input"> = {
    ref: input,
    value: text,
    onChange: ({ target: { value, selectionEnd } }) =>
      onText(clean(value), clean(value.slice(0, selectionEnd ?? value.length)).length),
    onSelect: ({ currentTarget: { value, selectionEnd } }) => {
      if (value === text) onText(value, selectionEnd ?? value.length);
    },
    onBlur: () => setTimeout(focus),
    autoComplete: "off",
    spellCheck: false,
    enterKeyHint: "send",
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-expanded": row !== null,
    "aria-controls": row ? rowId : undefined,
    "aria-activedescendant": row ? optionId(rowId, row.mark) : undefined,
  };
  return { rowId, props };
}
