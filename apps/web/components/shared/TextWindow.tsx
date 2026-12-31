// A window of text over the page and over the Esc menu: the arrow keys scroll it, and Esc or its button closes it.
import { type ReactNode, useId, useRef } from "react";
import { useModal } from "../game/setup/modal";
import css from "./TextWindow.module.scss";

type Props = {
  title: string;
  /** A sentence under the title. */
  about: string;
  /** What the text is, for a screen reader. */
  label: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
};

export function TextWindow({ title, about, label, wide = false, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const id = useId();
  useModal(dialog, text);
  return (
    <dialog ref={dialog} className={css.window} data-wide={wide || undefined} aria-labelledby={id} onClose={onClose}>
      <h2 id={id}>{title}</h2>
      <p className={css.reason}>{about}</p>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the arrow keys scroll it */}
      <div ref={text} className={css.words} tabIndex={0} role="region" aria-label={label}>
        {children}
      </div>
      <button type="button" className={css.done} onClick={() => dialog.current?.close()}>
        Close
      </button>
    </dialog>
  );
}
