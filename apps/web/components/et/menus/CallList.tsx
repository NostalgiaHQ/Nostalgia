"use client";

// The small list beside the crosshair: the voice menu, the fireteam's calls and its own menu, the votes. One plays on
// while it is open, so it leaves the keyboard to the game but for its own keys: a digit or the original's letter picks a
// row, Backspace goes back, and the key that opened it shuts it. A key that was held before goes on moving the player.
import type { ListRow, ListView } from "@/lib/et/hud/view";
import { nameAt, rowKey } from "@/lib/et/menus/keys";
import { isTaken, rowOf, rowSizes } from "@/lib/et/menus/lists";
import { measure } from "../hud/measure";
import { Key, KeyAt } from "../Key";
import { SignIcon } from "../Signs";
import css from "./CallList.module.scss";
import { LIST_KEYS } from "./keys";
import { Menu } from "./Menu";
import { Choices } from "./pieces";
import { useMenuKeys } from "./useMenuKeys";

export interface CallListProps {
  view: ListView;
  onRow: (row: ListRow) => void;
  /** To the list before, or shut where there is none. */
  onBack: () => void;
  onClose: () => void;
  /** Over a page of text, which must not show through. */
  solid?: boolean;
}

export function CallList({ view, onRow, onBack, onClose, solid = false }: CallListProps) {
  const opener = LIST_KEYS[view.opens];
  const closes = opener && nameAt(opener);
  useMenuKeys((key, event) => {
    if (event.repeat) return /^\d$/.test(key) || key === closes || key === "Backspace";
    const picks = rowKey(event);
    const row = rowOf(view, picks);
    if (row) onRow(row);
    else if (key === closes || key === "Escape") onClose();
    else if (key === "Backspace") onBack();
    else return isTaken(view, picks);
    return true;
  });
  return (
    <Menu label={view.title} veil="none" through>
      <aside className={css.list} data-solid={solid || undefined}>
        <h3>
          {opener && <KeyAt at={opener} filled mute />}
          <b>{view.title}</b>
          <span>{view.to}</span>
        </h3>
        <Choices label={view.title}>
          {view.rows.map((row) => (
            <Row key={`${row.key} ${row.text}`} row={row} onRow={onRow} />
          ))}
        </Choices>
        {view.back !== null && (
          <p>
            <button type="button" className={css.row} onClick={onBack}>
              <Key mute>⌫</Key>
              <span>Back</span>
            </button>
          </p>
        )}
      </aside>
    </Menu>
  );
}

function Row({ row, onRow }: { row: ListRow; onRow: CallListProps["onRow"] }) {
  const { key, letter, sign, text, more, locked } = row;
  const sizes = rowSizes(row, measure);
  return (
    <button
      type="button"
      className={css.row}
      aria-disabled={locked || undefined}
      title={locked ? "It is full" : undefined}
      onClick={locked ? undefined : () => onRow(row)}
    >
      <Key mute>{key}</Key>
      {sign && <SignIcon sign={sign} size={17} />}
      <span style={{ fontSize: sizes.text, minInlineSize: sizes.keeps }}>{text}</span>
      {more && <small style={{ fontSize: sizes.more }}>{more}</small>}
      {letter && <u aria-hidden="true">{letter}</u>}
    </button>
  );
}
