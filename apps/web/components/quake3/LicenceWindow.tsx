// id Software's licence for the files a server sends its players. It allows free copies only with the licence beside
// them, so the page that brings the copies shows it.
import { useRef } from "react";
import { useModal } from "../game/setup/modal";
import css from "./Quake3.module.scss";

export type Licence = { title: string; text: string };

/** The licence in its owner's words, paragraph by paragraph. */
export function LicenceText({ title, text }: Licence) {
  return (
    <>
      <h3>{title}</h3>
      {text
        .split("\n\n")
        .filter((paragraph) => paragraph.trim())
        .map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
    </>
  );
}

export function LicenceWindow({ licence, onClose }: { licence: Licence; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLDivElement>(null);
  useModal(dialog, text);
  return (
    <dialog ref={dialog} className={css.licence} aria-labelledby="licence-title" onClose={onClose}>
      <h2 id="licence-title">Licence of the game files</h2>
      <p className={css.reason}>
        id Software gives away Quake III Arena’s demo and its 1.32 patch. Their files come to you under this licence.
      </p>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the arrow keys scroll it */}
      <div ref={text} className={css.words} tabIndex={0} role="region" aria-label="Licence">
        <LicenceText {...licence} />
      </div>
      <button type="button" className={css.done} onClick={() => dialog.current?.close()}>
        Close
      </button>
    </dialog>
  );
}
