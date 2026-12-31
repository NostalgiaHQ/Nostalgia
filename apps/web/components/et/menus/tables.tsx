// What the tables of the scores and of the end are made of: the head of a side with its XP, and a name in the room it has.
import type { CSSProperties, ReactNode } from "react";
import { type ClassName, type Side, SIDE_NAMES } from "@/lib/et/hud/classes";
import { fitLine } from "@/lib/et/hud/fit";
import { written } from "@/lib/et/hud/pieces";
import type { Fact } from "@/lib/et/menus/tables";
import { measure } from "../hud/measure";
import { SideIcon, SignIcon } from "../Signs";
import css from "./Tables.module.scss";

/** The number stands over the column of the players' XP. after: how many columns are right of it. */
export const Sum = ({ xp, after = 0 }: { xp: number; after?: number }) => (
  <strong className={css.sum} style={{ "--after": after } as CSSProperties}>
    {written(xp)}
    <small>XP</small>
  </strong>
);

interface HeadProps {
  side: Side;
  /** Null: not told before the match. */
  xp: number | null;
  after: number;
  children?: ReactNode;
}
export const SideHead = ({ side, xp, after, children }: HeadProps) => (
  <h2 className={css.head} data-side={side}>
    <SideIcon side={side} size={20} />
    <b>{SIDE_NAMES[side]}</b>
    {children}
    {xp !== null && <Sum xp={xp} after={after} />}
  </h2>
);

/** A long name gets smaller letters first. `width`: the room it has, in the menus' own pixels. */
export const Name = ({ name, width, size }: { name: string; width: number; size: number }) => (
  <span className={css.name} style={{ fontSize: fitLine(name, width, size, measure) }}>
    {name}
  </span>
);

export const Facts = ({ facts, className = "" }: { facts: readonly Fact[]; className?: string }) => (
  <dl className={`${css.facts} ${className}`}>
    {facts.map(([word, value]) => (
      <div key={word}>
        <dt>{word}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

interface NumbersProps {
  cls: ClassName | null;
  /** Null: one's own. */
  name: string | null;
  facts: readonly Fact[];
  children?: ReactNode;
}
/** Somebody's numbers in one row. */
export const Numbers = ({ cls, name, facts, children }: NumbersProps) => (
  <section className={css.numbers} aria-label={name === null ? "Your numbers" : `The numbers of ${name}`}>
    <h3>
      {cls && <SignIcon sign={cls} size={17} />}
      {name ?? "You"}
    </h3>
    <Facts facts={facts} />
    {children}
  </section>
);
