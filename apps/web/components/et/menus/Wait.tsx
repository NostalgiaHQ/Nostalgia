"use client";

// The small list at the right while one waits for the next start and sees a friend's game: how long, as what, with what,
// from where. P opens the class and then the weapon, I the start, digits pick, L opens all the questions of joining.
import type { ReactNode } from "react";
import type { ArmChoice, JoinView, WaitView } from "@/lib/et/hud/view";
import { PAGE_KEYS } from "@/lib/et/keys";
import { freeSeconds, type JoinPick, pickOf } from "@/lib/et/menus/joining";
import { ROW_KEYS, waitAct, type WaitRow } from "@/lib/et/menus/waiting";
import { count } from "@/lib/et/hud/pieces";
import { Digits } from "../Digits";
import { Key, KeyAt } from "../Key";
import { SignIcon } from "../Signs";
import { Locked, Outline, roundsOf } from "./choices";
import { StartRows } from "./JoinStart";
import { Menu } from "./Menu";
import { Cell, Choices, Disc, Pick, stopOf } from "./pieces";
import { useMenuKeys } from "./useMenuKeys";
import css from "./Wait.module.scss";

export interface WaitProps {
  view: WaitView;
  /** The choices in the rows, and what is chosen. */
  choices: JoinView;
  open: WaitRow | null;
  onOpen: (row: WaitRow | null) => void;
  /** Counts at once. */
  onPick: (pick: JoinPick) => void;
  /** Opens the whole of joining. */
  onAll: () => void;
}

export function Wait(props: WaitProps) {
  const { view, choices, open, onOpen, onPick, onAll } = props;
  const out = view.back === "never";
  useMenuKeys((key, { repeat }) => {
    const act = out ? null : waitAct(key, repeat, open);
    if (act?.does === "open") onOpen(act.row);
    else if (act?.does === "all") onAll();
    else if (act?.does === "pick" && open) {
      const pick = pickOf(choices, open, key);
      if (pick) onPick(pick);
    }
    return act !== null;
  });
  const { next } = view;
  const { trail } = choices;
  const textOf = (row: WaitRow) => trail.find(({ step }) => step === row)?.text ?? "";
  const line = (row: WaitRow, lead: ReactNode, text: string, inside: ReactNode) => (
    <Line key={row} row={row} open={open} lead={lead} text={text} onOpen={onOpen}>
      {inside}
    </Line>
  );
  return (
    <Menu label="Your next start" veil="none" through>
      <aside className={css.wait}>
        <Back view={view} />
        {!out && (
          <>
            {line(
              "class",
              <SignIcon sign={choices.picks.cls} size={22} />,
              textOf("class"),
              <Classes choices={choices} onPick={onPick} />,
            )}
            {line(
              "weapon",
              <Cell art={trail.find(({ step }) => step === "weapon")?.art ?? "knife"} size={15} wide={44} />,
              textOf("weapon"),
              <Weapons choices={choices} onPick={onPick} />,
            )}
            {line(
              "start",
              <SignIcon sign="spawn" size={22} />,
              next.lost ? next.start : textOf("start"),
              <div className={css.starts}>
                <StartRows view={choices} onPick={onPick} />
              </div>,
            )}
            <button type="button" className={css.line} data-plain onClick={onAll}>
              <span className={css.lead}>
                <SignIcon sign={next.side === "axis" ? "bar" : "star"} size={20} />
              </span>
              <b>Side and all choices</b>
              <KeyAt at={PAGE_KEYS.join} mute />
            </button>
          </>
        )}
      </aside>
    </Menu>
  );
}

/** When one is back, or why not. */
function Back({ view: { back, left, lives } }: { view: WaitView }) {
  if (back === "never")
    return (
      <>
        <p className={css.back}>
          <b>No lives left</b>
        </p>
        <p className={css.out}>You watch until the match ends.</p>
      </>
    );
  const words = back === "wave" ? "Back in" : left === null ? "The match has not begun" : "The match starts in";
  return (
    <p className={css.back}>
      <span>
        {words}
        {lives !== null && <small>{count(lives, "life", "lives")} left</small>}
      </span>
      {left !== null && (
        <b>
          <Digits of={`${left} s`} />
        </b>
      )}
    </p>
  );
}

interface LineProps {
  row: WaitRow;
  open: WaitRow | null;
  lead: ReactNode;
  text: string;
  onOpen: WaitProps["onOpen"];
  children: ReactNode;
}
const Line = ({ row, open, lead, text, onOpen, children }: LineProps) => (
  <>
    <button
      type="button"
      className={css.line}
      aria-expanded={open === row}
      onClick={() => onOpen(open === row ? null : row)}
    >
      <span className={css.lead}>{lead}</span>
      <b>{text}</b>
      <KeyAt at={ROW_KEYS[row]} mute />
    </button>
    {open === row && children}
  </>
);

type InsideProps = { choices: JoinView } & { onPick: WaitProps["onPick"] };

/** Only faces and how many mates play it: the names are in their titles. */
function Classes({ choices: { classes, picks }, onPick }: InsideProps) {
  const stop = stopOf(classes.map(({ picked }) => picked));
  return (
    <Choices label="Class" className={css.faces}>
      {classes.map((one, i) => (
        <Pick
          key={one.cls}
          on={one.picked}
          why={one.why && `${one.name}: ${one.why}`}
          title={one.name}
          stops={i === stop}
          onPick={() => onPick({ of: "class", cls: one.cls })}
          className={css.man}
        >
          <u aria-hidden="true">{i + 1}</u>
          <span className={css.face}>
            <Disc
              cls={one.cls}
              side={picks.side === "axis" ? "axis" : "allies"}
              on={one.picked}
              off={one.locked !== ""}
            />
          </span>
          <small data-now={one.players === 0 || undefined}>
            <span className={css.name}>{one.name}, </span>
            {one.locked ? "full" : one.players}
          </small>
        </Pick>
      ))}
    </Choices>
  );
}

function Weapons({ choices, onPick }: InsideProps) {
  const { firsts, seconds } = choices;
  const row = (of: "first" | "second", label: string, arms: readonly ArmChoice[], from: number) => {
    const stop = stopOf(arms.map(({ picked }) => picked));
    return (
      <Choices label={label} className={css.arms}>
        {arms.map(
          (arm, i) =>
            // A second weapon one has not earned is not worth a line here.
            (of === "first" || !arm.locked) && (
              <Pick
                key={arm.id}
                on={arm.picked}
                why={arm.why}
                only={arms.length < 2}
                stops={i === stop}
                onPick={() => onPick({ of, id: arm.id })}
                className={css.arm}
              >
                <Outline weapon={arm.weapon} height={19} width={56} />
                <b>{arm.weapon.name}</b>
                <small>
                  {arm.locked ? (
                    <Locked>{arm.locked.replace(" in use", "")}</Locked>
                  ) : (
                    roundsOf(arm).replace(/(\+ \d+) rounds/, "$1")
                  )}
                </small>
                <Key mute>{from + i + 1}</Key>
              </Pick>
            ),
        )}
      </Choices>
    );
  };
  return (
    <>
      {row("first", "Weapon", firsts, 0)}
      {freeSeconds(choices) > 1 && row("second", "Second weapon", seconds, firsts.length)}
    </>
  );
}
