"use client";

// The box one types a line in, under the last ones that were said. Tab changes who hears it; with the row of emoticons
// open Tab puts one in (components/game/overlay/useChatBox.ts).
import type { EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { Audience } from "@/lib/et/hud/view";
import { EmoteRow } from "../../game/emotes/EmoteRow";
import type { OpenChatBox } from "../../game/overlay/useChatBox";
import { useSayInput } from "../../game/overlay/useSayInput";
import { Key } from "../Key";
import css from "./Lines.module.scss";

export interface Saying {
  box: OpenChatBox<Audience>;
  onText: (text: string, caret: number) => void;
}
const NAMES = { all: "To all", side: "To your side", fireteam: "To the fireteam" } as const satisfies Record<
  Audience,
  string
>;

export function SayBox({ saying: { box, onText }, emotes }: { saying: Saying; emotes: EmoteMode | null }) {
  const { text, caret, row, audience } = box;
  const { rowId, props } = useSayInput({ text, caret, row, onText });
  return (
    <>
      {row && emotes && (
        <div className={css.emotes}>
          <EmoteRow id={rowId} row={row} mode={emotes} />
        </div>
      )}
      <label className={css.say}>
        <b>{NAMES[audience]}</b>
        <input {...props} aria-label={NAMES[audience]} data-own-tab />
        <small aria-hidden="true">
          <Key>Enter</Key>
          <span>Send</span>
          <Key>Tab</Key>
          <span>{row ? "Put in" : "Who hears it"}</span>
          <Key>Esc</Key>
          <span>Cancel</span>
        </small>
      </label>
    </>
  );
}
