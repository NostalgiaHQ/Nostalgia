"use client";

// Joining, and changing one's mind during a match, one question at a time: the side, the class, the weapon, the starting
// place. Along the bottom stands what is chosen, and the button that takes it. A digit picks and leads on, Backspace goes
// one question back, Enter takes it, L closes. What the choices are and why one is locked is lib/et/hud/join.ts's.
import { useEffect, useRef } from "react";
import type { JoinStep, JoinView } from "@/lib/et/hud/view";
import { PAGE_KEYS } from "@/lib/et/keys";
import { joinAct, type JoinPick } from "@/lib/et/menus/joining";
import { Digits } from "../Digits";
import { Key, KeyAt } from "../Key";
import { SignIcon } from "../Signs";
import { JoinChoiceStep } from "./JoinStep";
import css from "./Join.module.scss";
import { Menu } from "./Menu";
import { Cell, Go, MenuClock } from "./pieces";
import { focusChoice, focusKey } from "./useFocusInside";
import { useMenuKeys } from "./useMenuKeys";

export interface JoinProps {
  view: JoinView;
  /** parts.floors: the addresses of the map's pictures. */
  floors: readonly (string | null)[];
  /** What was chosen is on its way to the server. */
  waits: boolean;
  onPick: (pick: JoinPick) => void;
  onStep: (step: JoinStep) => void;
  /** Takes what is chosen (view.go). */
  onJoin: () => void;
  /** Back to the match without a change; null: one is not in it. */
  onClose: (() => void) | null;
}
/** What each question needs. */
export type StepProps = Pick<JoinProps, "view" | "floors" | "onPick" | "onStep">;

export function Join(props: JoinProps) {
  const { view, waits, onPick, onStep, onJoin, onClose } = props;
  const { step, trail, next, go, said, clock } = view;
  const body = useRef<HTMLDivElement>(null);
  const join = () => {
    if (!waits) onJoin();
  };
  // Nothing changed: the clear button goes back to the match by itself.
  const close = go.orders.length > 0 ? onClose : null;

  useMenuKeys((key, { repeat }) => {
    // On a choice Enter takes that one. On the one that is taken already it goes on, as it does anywhere else.
    const button = document.activeElement?.closest("button");
    const other = button ? button.getAttribute("aria-pressed") !== "true" : false;
    const act = joinAct(view, { key, repeat }, { closes: onClose !== null, other });
    switch (act?.does) {
      case "pick":
        // The focus goes along, or Enter would take the choice it was left on.
        if (body.current) focusKey(body.current, key);
        onPick(act.pick);
        break;
      case "step":
        onStep(act.step);
        break;
      case "close":
        onClose?.();
        break;
      case "join":
        join();
    }
    return act !== null;
  });

  // The next question has the focus, unless one goes through the bar of the steps.
  useEffect(() => {
    if (body.current && !document.activeElement?.closest("[data-trail]")) focusChoice(body.current);
  }, [step]);

  return (
    <Menu label="Join the match" dialog className={css.join}>
      <MenuClock clock={clock} waves={false} />
      <header className={css.question}>
        <h2>{view.title}</h2>
        <div className={css.answer} role="status">
          {said && (
            <>
              <SignIcon sign="lock" size={15} />
              <span>{said}</span>
            </>
          )}
        </div>
        {!said && <p>{view.help}</p>}
      </header>
      <div ref={body} className={css.body}>
        <JoinChoiceStep {...props} />
      </div>
      <footer className={css.foot}>
        <nav className={css.trail} aria-label="Steps" data-trail>
          {trail.map((one) => (
            <button
              key={one.step}
              type="button"
              aria-current={one.here ? "step" : undefined}
              data-ahead={one.ahead || undefined}
              onClick={() => onStep(one.step)}
            >
              <small>{one.label}</small>
              <b>
                <Cell art={one.art} size={22} wide={one.step === "weapon" ? 48 : 22} />
                <span>{one.text}</span>
              </b>
            </button>
          ))}
        </nav>
        {next && (
          <p className={css.next}>
            <span>{next.label}</span>
            <b>
              <Digits of={`${next.left} s`} />
            </b>
          </p>
        )}
        {close && (
          <button type="button" className={css.close} onClick={close}>
            Close
            <KeyAt at={PAGE_KEYS.join} mute />
          </button>
        )}
        <Go className={css.go} onClick={join} aria-disabled={waits || undefined}>
          {waits ? "Waits for the server" : go.label}
          {!waits && <Key mute>Enter</Key>}
        </Go>
      </footer>
    </Menu>
  );
}
