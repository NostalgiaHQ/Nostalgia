// The card a game starts from: the player's name and settings, and Play.
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { PlayIcon } from "../Icons";
import type { Box } from "@/lib/shared/pictureSize";
import { gameName, NAME_LENGTH, type Quake3Setup } from "@/lib/quake3/setup";
import css from "./Quake3.module.scss";
import { SetupRows } from "./SetupRows";

type Props = {
  setup: Quake3Setup;
  box: Box;
  onChange: (setup: Quake3Setup) => void;
  onPlay: (setup: Quake3Setup) => void;
  /** Rows under the settings. */
  children?: ReactNode;
};

/** The player's own copy of the full game's file, on a server that doesn't send it. */
export function OwnFileRow({ name, kept, onRemove }: { name: string; kept: boolean; onRemove: () => void }) {
  return (
    <div className={css.row}>
      <span className={css.own}>
        <b>Your game file</b>
        <small>
          {kept ? `${name} is in this browser.` : `${name} is here for this visit. The browser had no room to keep it.`}
        </small>
      </span>
      <button type="button" className={css.button} onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

export function SetupCard({ setup, box, onChange, onPlay, children }: Props) {
  const [typed, setTyped] = useState(setup.name);
  const problem = useId();
  const name = gameName(typed);
  const play = (e: FormEvent) => {
    e.preventDefault();
    if (name) onPlay({ ...setup, name });
  };
  return (
    <form className={css.card} onSubmit={play}>
      <h2>Before you play</h2>
      <label className={css.name}>
        <span>Name</span>
        <input
          type="text"
          value={typed}
          maxLength={NAME_LENGTH}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!name}
          aria-describedby={name ? undefined : problem}
          onChange={(e) => setTyped(e.target.value)}
        />
        {!name && (
          <small id={problem} role="alert">
            Use letters, numbers or common signs.
          </small>
        )}
      </label>
      <SetupRows setup={setup} box={box} onChange={onChange} />
      {children}
      <button type="submit" className={css.main} disabled={!name}>
        <PlayIcon />
        Play <kbd>Enter</kbd>
      </button>
    </form>
  );
}
