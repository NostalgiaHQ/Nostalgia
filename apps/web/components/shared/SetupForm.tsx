// The card a game starts from: the player's name, the game's settings, and Play.
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { PlayIcon } from "../Icons";
import css from "./Page.module.scss";
import { useLostFocus } from "./useLostFocus";

type Props = {
  name: string;
  /** The longest name the game takes. */
  longest: number;
  /** The name as the game has it, or null for one with nothing left of it. */
  inGame: (typed: string) => string | null;
  /** How many places the server has, when all of them are taken. */
  full: number | null;
  onPlay: (name: string) => void;
  /** The settings. */
  children?: ReactNode;
};

export function SetupForm({ name: start, longest, inGame, full, onPlay, children }: Props) {
  const [typed, setTyped] = useState(start);
  const about = useId();
  const go = useRef<HTMLButtonElement>(null);
  const name = inGame(typed);
  const other = name !== null && name !== typed.trim();
  // Enter plays from the first moment, as the button says.
  useLostFocus(go);
  const play = (e: FormEvent) => {
    e.preventDefault();
    if (name) onPlay(name);
  };
  return (
    <form className={css.card} onSubmit={play}>
      <h2>Before you play</h2>
      <label className={css.name}>
        <span>Name</span>
        <input
          type="text"
          value={typed}
          maxLength={longest}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!name}
          aria-describedby={!name || other ? about : undefined}
          onChange={(e) => setTyped(e.target.value)}
        />
        {!name && (
          <small id={about} role="alert">
            Use letters from A to Z, numbers or common signs.
          </small>
        )}
        {other && <small id={about}>Others see: {name}</small>}
      </label>
      {children}
      {full !== null && (
        <p className={css.full} role="alert">
          The server is full: all {full} places are taken. Start now, and you get in if one is free by then.
        </p>
      )}
      <button ref={go} type="submit" className={css.main} disabled={!name}>
        <PlayIcon />
        {full === null ? "Play" : "Start anyway"} <kbd>Enter</kbd>
      </button>
    </form>
  );
}
