// The questions of joining that are answered with cards: the side, the class, the weapons (design/enemy-territory/join.js).
import type { SideChoice } from "@/lib/et/hud/view";
import { freeSeconds } from "@/lib/et/menus/joining";
import { Key } from "../Key";
import { SignIcon } from "../Signs";
import { Carries, Locked, matesOf, Outline, roundsOf } from "./choices";
import type { StepProps } from "./Join";
import css from "./JoinChoices.module.scss";
import { Choices, Disc, InSide, Level, Mix, Pick, stopOf } from "./pieces";

/* ---- The side ---- */

const SIGNS = { allies: "star", axis: "bar", watch: "binoculars" } as const;
const Does = ({ side: { locked, does } }: { side: SideChoice }) => (
  <small>{locked ? <Locked>{locked}</Locked> : does}</small>
);

export function JoinSides({ view, onPick }: StepProps) {
  const stop = stopOf(view.sides.map(({ picked }) => picked));
  return (
    <Choices label="Side" className={css.halves}>
      {view.sides.map((side, i) => {
        const pick = {
          on: side.picked,
          why: side.why,
          stops: i === stop,
          onPick: () => onPick({ of: "side", side: side.side }),
        };
        const of = side.side === "watch" ? null : side.side;
        const sign = <SignIcon sign={SIGNS[side.side]} size={of ? 64 : 24} />;
        if (!of)
          return (
            <Pick key={side.side} {...pick} className={css.wide}>
              <span className={css.lead}>{sign}</span>
              <span>
                <b>{side.name}</b>
                <Does side={side} />
              </span>
              <span className={css.count}>{side.players}</span>
              <Key mute>{i + 1}</Key>
            </Pick>
          );
        return (
          <Pick key={side.side} {...pick} className={css.card}>
            <Key mute>{i + 1}</Key>
            <InSide side={of}>{sign}</InSide>
            <b>{side.name}</b>
            <Does side={side} />
            <p className={css.task}>{side.task}</p>
            {side.classes && <Mix classes={side.classes} className={css.mix} />}
            <span className={css.count}>
              {side.players}
              <small>{side.players === 1 ? "player" : "players"}</small>
            </span>
          </Pick>
        );
      })}
    </Choices>
  );
}

/* ---- The class ---- */

export function JoinClasses({ view, onPick }: StepProps) {
  const stop = stopOf(view.classes.map(({ picked }) => picked));
  const side = view.picks.side === "axis" ? "axis" : "allies";
  return (
    <Choices label="Class" className={css.cards}>
      {view.classes.map((one, i) => (
        <Pick
          key={one.cls}
          on={one.picked}
          why={one.why}
          stops={i === stop}
          onPick={() => onPick({ of: "class", cls: one.cls })}
          className={css.card}
        >
          <Key mute>{i + 1}</Key>
          <span className={css.face}>
            <Disc cls={one.cls} side={side} on={one.picked} off={one.locked !== ""} />
          </span>
          <b>{one.name}</b>
          <small data-now={one.players === 0 || undefined}>
            {one.locked ? <Locked>{one.locked}</Locked> : matesOf(one)}
          </small>
          <p>{one.does}</p>
          <Carries things={one.carries} />
          <span className={css.skill}>
            <SignIcon sign={one.skill.skill} size={17} />
            <span>{one.skill.name}</span>
            <Level level={one.skill.level} />
          </span>
        </Pick>
      ))}
    </Choices>
  );
}

/* ---- The weapons ---- */

export function JoinWeapons({ view, onPick, onStep }: StepProps) {
  const { firsts, seconds } = view;
  const chooses = freeSeconds(view) > 1;
  const stop = stopOf(firsts.map(({ picked }) => picked));
  const secondStop = stopOf(seconds.map(({ picked }) => picked));
  return (
    <>
      <Choices label="Weapon" className={css.cards}>
        {firsts.map((arm, i) => (
          <Pick
            key={arm.id}
            on={arm.picked}
            why={arm.why}
            only={firsts.length < 2}
            stops={i === stop}
            onPick={() => onPick({ of: "first", id: arm.id })}
            className={css.card}
          >
            <Key mute>{i + 1}</Key>
            <span className={css.arm}>
              <Outline weapon={arm.weapon} height={52} width={200} />
            </span>
            <b>{arm.weapon.name}</b>
            <small>{arm.locked ? <Locked>{arm.locked}</Locked> : roundsOf(arm)}</small>
            <p>{arm.note}</p>
          </Pick>
        ))}
      </Choices>
      {seconds.length > 0 && (
        <section className={css.also}>
          <h3 id="et-second">Second weapon</h3>
          <Choices label="Second weapon" className={css.cards}>
            {seconds.map((arm, i) => (
              <Pick
                key={arm.id}
                on={arm.picked}
                why={arm.why}
                only={!chooses && !arm.locked}
                stops={i === secondStop}
                onPick={() => onPick({ of: "second", id: arm.id })}
                className={css.kind}
              >
                {chooses && !arm.locked && <Key mute>{firsts.length + i + 1}</Key>}
                <span className={css.arm}>
                  <Outline weapon={arm.weapon} height={20} width={200} />
                </span>
                <b>{arm.weapon.name}</b>
                <small>{arm.locked ? <Locked>{arm.locked}</Locked> : roundsOf(arm)}</small>
              </Pick>
            ))}
          </Choices>
          {chooses && (
            <button type="button" className={css.onward} onClick={() => onStep("start")}>
              Next
            </button>
          )}
        </section>
      )}
    </>
  );
}
