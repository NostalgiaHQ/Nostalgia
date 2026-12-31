// The faces to choose from: a player's character. One group of radio buttons, so the arrow keys go through it.
import type { CSSProperties } from "react";
import { CHARACTERS, FACE_COLUMNS } from "@/lib/openarena/characters";
import css from "./Cast.module.scss";

type Props = {
  art: string;
  value: string;
  className?: string;
  onChange: (character: string) => void;
};

export function Cast({ art, value, className = "", onChange }: Props) {
  return (
    <fieldset
      className={`${css.cast} ${className}`}
      style={{ "--faces": `url("${art}/faces.webp")`, "--columns": FACE_COLUMNS } as CSSProperties}
    >
      <legend className={css.words}>Your character</legend>
      {CHARACTERS.map(({ id, name, face, colour }) => (
        <label key={id} title={name} style={{ "--face": face, "--own": colour } as CSSProperties}>
          <input type="radio" name="character" value={id} checked={id === value} onChange={() => onChange(id)} />
          <i />
          <span className={css.words}>{name}</span>
        </label>
      ))}
    </fieldset>
  );
}
