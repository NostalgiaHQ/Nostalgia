// The small pieces Enemy Territory's menus are made of: a choice, a row of choices, a sign in its square, the face
// of a class in its ring, how far a skill is, the match's time.
import type { ComponentProps, KeyboardEvent, ReactNode } from "react";
import type { Art, Sign } from "@/lib/et/hud/art";
import { CLASSES, type ClassName, type Side } from "@/lib/et/hud/classes";
import { asClock } from "@/lib/et/hud/clock";
import type { ClockView } from "@/lib/et/hud/view";
import { arrowTo } from "@/lib/et/menus/keys";
import { Digits } from "../Digits";
import { Face } from "../Faces";
import { SideIcon, SignIcon } from "../Signs";
import { heightWithin, WeaponIcon } from "../Weapons";
import css from "./Menu.module.scss";

/* ---- Choices ---- */

interface PickProps {
  /** Chosen. */
  on: boolean;
  onPick: () => void;
  /** Why it can't be picked, in a sentence; empty: it can. */
  why?: string;
  /** Another word for the pointer and the screen reader. */
  title?: string;
  /** There is nothing else to take: no frame around it. */
  only?: boolean;
  /** Where Tab stops in a row (Choices): at one of them. */
  stops?: boolean;
  className?: string;
  children: ReactNode;
}
export function Pick({
  on,
  onPick,
  why = "",
  title = "",
  only = false,
  stops = true,
  className = "",
  children,
}: PickProps) {
  return (
    <button
      type="button"
      className={`${css.pick} ${className}`}
      aria-pressed={on}
      aria-disabled={why !== "" || undefined}
      data-only={only || undefined}
      title={why || title || undefined}
      tabIndex={stops ? 0 : -1}
      onClick={why ? undefined : onPick}
    >
      {children}
    </button>
  );
}

/** The arrows go from one button of a row to the next; Tab goes on to the next row. */
function arrows(event: KeyboardEvent<HTMLElement>) {
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button")];
  const to = arrowTo(event.key, buttons.indexOf(event.target as HTMLElement), buttons.length);
  if (to === null) return;
  event.preventDefault();
  buttons[to]!.focus();
}

/** Choices beside or under each other, of which one is taken. */
export const Choices = ({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) => (
  // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrows move between the buttons in it
  <div role="group" aria-label={label} className={className} onKeyDown={arrows}>
    {children}
  </div>
);
/** Which of a row Tab stops at: what is chosen, or the first. */
export const stopOf = (picked: readonly boolean[]): number => Math.max(0, picked.indexOf(true));

export const Go = ({ className = "", ...button }: ComponentProps<"button">) => (
  <button type="button" className={`${css.go} ${className}`} {...button} />
);

/* ---- Signs ---- */

/** Any sign or weapon in a cell of one width, so that the words after it stand under each other. */
export const Cell = ({ art, size = 18, wide = size + 8 }: { art: Art; size?: number; wide?: number }) => (
  <i className={css.cell} style={{ inlineSize: wide, blockSize: size }}>
    <WeaponIcon art={art} height={heightWithin(art, size, wide)} />
  </i>
);

/** A sign in its square, as on the round map. now: amber. */
export const Tile = ({
  sign,
  size = "full",
  now = false,
}: {
  sign: Sign;
  size?: "full" | "small" | "least";
  now?: boolean;
}) => (
  <i className={css.tile} data-now={now || undefined} {...(size === "full" ? {} : { [`data-${size}`]: true })}>
    <SignIcon sign={sign} size={{ full: 19, small: 16, least: 14 }[size]} />
  </i>
);

/** The face of a class in its ring, with its sign. */
export const Disc = ({
  cls,
  side,
  on = false,
  off = false,
}: {
  cls: ClassName;
  side: Side;
  on?: boolean;
  off?: boolean;
}) => (
  <span className={css.disc} data-on={on || undefined} data-off={off || undefined}>
    <Face cls={cls} side={side} size={46} />
    <svg className={css.ring} viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">
      <circle cx="30" cy="30" r="26" />
      <circle cx="30" cy="30" r="26" />
    </svg>
    <i className={css.job}>
      <SignIcon sign={cls} size={13} />
    </i>
  </span>
);

/** How far a skill is, of four. `before`: a level won in this match is amber, the ones before are light. */
export const Level = ({ level, before = level }: { level: number; before?: number }) => (
  <span className={css.level} role="img" aria-label={`Level ${level} of 4`}>
    {[1, 2, 3, 4].map((n) => (
      <i key={n} data-on={n <= before || undefined} data-new={(n > before && n <= level) || undefined} />
    ))}
  </span>
);

/** How many of each class. */
export const Mix = ({ classes, className }: { classes: Readonly<Record<ClassName, number>>; className?: string }) => (
  <ul className={className}>
    {(Object.entries(classes) as [ClassName, number][]).map(([cls, count]) => (
      <li key={cls} data-none={count === 0 || undefined} title={CLASSES[cls].name}>
        <SignIcon sign={cls} size={18} label={CLASSES[cls].name} />
        {count}
      </li>
    ))}
  </ul>
);

/**
 * The match's time in its place at the top, with the next start of the own side: the page is not told the enemy's. Before
 * the match its words stand there. `full`: with the whole time.
 */
export function MenuClock({
  clock,
  waves = true,
  full = false,
}: {
  clock: ClockView;
  waves?: boolean;
  full?: boolean;
}) {
  const { phase, words, left, of } = clock;
  if (phase === "over") return null;
  if (words || left === null)
    return (
      <p className={css.clock} data-words>
        <b>{[words, left !== null && (phase === "early" ? `${left} s` : asClock(left))].filter(Boolean).join(" ")}</b>
      </p>
    );
  return (
    <p className={css.clock}>
      {waves &&
        clock.waves.slice(0, 1).map((wave) => (
          <span key={wave.side} className={css.side} data-side={wave.side} title="Seconds to your side's next start">
            <SideIcon side={wave.side} size={13} />
            <Digits of={wave.left} />
          </span>
        ))}
      <b>
        <Digits of={asClock(left)} />
      </b>
      {full && of !== null && <small>of {asClock(of)}</small>}
    </p>
  );
}

/** A name or a word in the colour of its side. */
export const InSide = ({ side, className = "", ...rest }: ComponentProps<"b"> & { side: Side | null }) => (
  <b className={`${css.side} ${className}`} data-side={side ?? undefined} {...rest} />
);
