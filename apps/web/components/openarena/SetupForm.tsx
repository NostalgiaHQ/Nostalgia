// What a game starts from, beside the character: the player's name and settings, and Play.
import { type FormEvent, useId, useState } from "react";
import type { OpenArenaSetup } from "@/lib/openarena/setup";
import { gameName, NAME_LENGTH } from "@/lib/quake3/setup";
import type { Box } from "@/lib/shared/pictureSize";
import { PlayIcon } from "../Icons";
import css from "./Select.module.scss";
import { Settings } from "./Settings";

type Props = {
  setup: OpenArenaSetup;
  box: Box;
  /** How many places the server has, when all of them are taken. */
  full: number | null;
  onChange: (setup: OpenArenaSetup) => void;
  onPlay: (setup: OpenArenaSetup) => void;
};

export function SetupForm({ setup, box, full, onChange, onPlay }: Props) {
  const [typed, setTyped] = useState(setup.name);
  const about = useId();
  const name = gameName(typed);
  const other = name !== null && name !== typed.trim();
  const play = (e: FormEvent) => {
    e.preventDefault();
    if (name) onPlay({ ...setup, name });
  };
  return (
    <form className={css.slab} onSubmit={play}>
      <h2>Before you play</h2>
      <label className={css.name}>
        <span>Your name</span>
        <input
          type="text"
          value={typed}
          maxLength={NAME_LENGTH}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!name}
          aria-describedby={!name || other ? about : undefined}
          onChange={(e) => setTyped(e.target.value)}
        />
        {!name && (
          <small id={about} role="alert">
            Use letters, numbers or common signs.
          </small>
        )}
        {other && <small id={about}>Others see: {name}</small>}
      </label>
      <Settings setup={setup} box={box} onChange={onChange} />
      {full !== null && (
        <p className={css.full} role="alert">
          The server is full: all {full} places are taken. Start now, and you get in if one is free by then.
        </p>
      )}
      <button type="submit" data-long={full !== null || undefined} className={css.play} disabled={!name}>
        <PlayIcon />
        {full === null ? "Play" : "Start anyway"} <kbd>Enter</kbd>
      </button>
    </form>
  );
}
