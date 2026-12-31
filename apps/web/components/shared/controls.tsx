// The setup's controls in the glass look: a row of buttons with one chosen, a switch and a slider. They behave as the
// Counter-Strike setup's do (components/game/setup/controls.tsx), whose styles belong to the Retro Panel theme.
import type { KeyboardEvent, ReactNode } from "react";
import type { Range } from "@/lib/game/setup/picture";
import { choiceIndex } from "../game/setup/choiceKeys";
import css from "./controls.module.scss";

type ChoiceProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const at = options.findIndex((option) => option.value === value);
    const next = choiceIndex(e.key, at, options.length);
    if (next === undefined) return;
    e.preventDefault();
    onChange(options[next]!.value);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <div className={css.choice} role="radiogroup" tabIndex={-1} aria-label={label} onKeyDown={onKeyDown}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      className={css.switch}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    >
      <i />
    </button>
  );
}

type SliderProps = {
  label: string;
  range: Range;
  value: number;
  onChange: (value: number) => void;
  /** The value as the row shows it, and as a screen reader reads it. */
  show: (value: number) => string;
};

export function Slider({ label, range, value, onChange, show }: SliderProps) {
  return (
    <span className={css.slider}>
      <input
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        aria-label={label}
        aria-valuetext={show(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output aria-hidden="true">{show(value)}</output>
    </span>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={css.row}>
      <b>{label}</b>
      {children}
    </div>
  );
}
