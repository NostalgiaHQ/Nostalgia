"use client";

// The lower left corner: the player's health and stamina, class, rank, XP and skills, and what is special about them now.
// While they look through another's eyes the numbers are that one's.
import { CLASSES } from "@/lib/et/hud/classes";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { Live, OwnView } from "@/lib/et/hud/view";
import { Digits } from "../Digits";
import { RankIcon, SignIcon } from "../Signs";
import { Bar, LiveBar } from "./Bar";
import css from "./Corners.module.scss";
import { Skills } from "./Skills";

const stamina = (live: Live) => live.stamina;
const breath = (live: Live) => live.breath;
const adrenaline = (live: Live) => live.adrenaline;

export function Own({ parts }: { parts: Pick<HudParts, "own" | "live"> }) {
  const own = useSource(parts.own);
  if (!own) return null;
  const { through, cls, rank, xp, health, healthMax, low, skills, underWater } = own;
  return (
    <section className={css.you} aria-label={through ? `What ${through} has` : "What you have"}>
      <Bar upright share={health / healthMax} tone={own.shielded ? "shield" : low ? "low" : undefined} />
      <LiveBar
        upright
        thin
        live={parts.live}
        of={underWater ? breath : own.adrenaline ? adrenaline : stamina}
        tone={underWater ? "air" : own.adrenaline ? "ready" : "soft"}
      />
      <div>
        <p className={css.who}>
          <SignIcon sign={cls} size={20} label={CLASSES[cls].name} />
          <RankIcon level={rank.level} size={15} label={rank.name} className={css.rank} />
          <b>{xp} XP</b>
          <Special own={own} />
        </p>
        <strong data-low={low || undefined}>
          <Digits of={health} />
        </strong>
      </div>
      <Skills skills={skills} className={css.skills} />
    </section>
  );
}

/** Signs that are there only while they are true. */
const Special = ({ own: { lives, carries, disguise, adrenaline: strong, shielded } }: { own: OwnView }) => (
  <>
    {lives !== null && (
      <span className={css.special} title="Lives left">
        <SignIcon sign="heart" size={15} label="Lives left" />
        {lives}
      </span>
    )}
    {carries && <SignIcon sign="documents" size={18} label="You carry the papers" className={css.now} />}
    {disguise && (
      <span className={css.special}>
        <SignIcon sign="disguise" size={17} label="In the uniform of" className={css.now} />
        <SignIcon sign={disguise} size={15} label={CLASSES[disguise].name} />
      </span>
    )}
    {strong && <SignIcon sign="adrenaline" size={18} label="Adrenaline" className={css.now} />}
    {shielded && <SignIcon sign="shield" size={17} label="Nothing hurts you for a moment" className={css.now} />}
  </>
);
