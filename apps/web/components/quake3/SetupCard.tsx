// The card a game starts from: the player's name and settings, and Play.
import type { ReactNode } from "react";
import type { Box } from "@/lib/shared/pictureSize";
import { gameName, NAME_LENGTH, type Quake3Setup } from "@/lib/quake3/setup";
import page from "../shared/Page.module.scss";
import { SetupForm } from "../shared/SetupForm";
import css from "./Quake3.module.scss";
import { SetupRows } from "./SetupRows";

type Props = {
  setup: Quake3Setup;
  box: Box;
  /** How many places the server has, when all of them are taken. */
  full: number | null;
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
      <button type="button" className={page.button} onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

export const SetupCard = ({ setup, box, full, onChange, onPlay, children }: Props) => (
  <SetupForm
    name={setup.name}
    longest={NAME_LENGTH}
    inGame={gameName}
    full={full}
    onPlay={(name) => onPlay({ ...setup, name })}
  >
    <SetupRows setup={setup} box={box} onChange={onChange} />
    {children}
  </SetupForm>
);
