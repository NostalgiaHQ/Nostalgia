// The row of emoticons over the chat box (design/chat-emotes.html, the row). The box keeps the keyboard: Tab puts the
// marked one in, and the arrows move the marker (useChatBox).
import { rowAt } from "@nostalgia/theme/src/emotes/row";
import { codeOf, type EmoteMode } from "@nostalgia/theme/src/emotes/codes";
import type { EmoteRowState } from "../overlay/useChatBox";
import { Emote } from "./Emote";
import css from "./Emotes.module.scss";

export const optionId = (row: string, at: number) => `${row}-${at}`;

/** `id` is the box's, which names the row and its marked option to screen readers (useSayInput). */
export function EmoteRow({ id, row, mode }: { id: string; row: EmoteRowState; mode: EmoteMode }) {
  const { start, shown } = rowAt(row.found, row.mark);
  return (
    <div id={id} className={css.row} role="listbox" aria-label="Emoticons">
      {shown.map((name, i) => {
        const marked = start + i === row.mark;
        return (
          <span key={name} id={optionId(id, start + i)} className={css.option} role="option" aria-selected={marked}>
            <Emote mode={mode} name={name} />
            {marked && codeOf(name)}
          </span>
        );
      })}
    </div>
  );
}
