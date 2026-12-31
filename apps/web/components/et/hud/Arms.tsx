"use client";

// The lower right corner: the weapon with its rounds, the hand grenades, and the charge for what the class has it for.
import { useRef } from "react";
import type { HudParts } from "@/lib/et/hud/link";
import type { Source } from "@/lib/et/hud/source";
import { isShape } from "@/lib/et/hud/art";
import { useSource } from "@/lib/et/hud/useSource";
import type { ArmsView, Live } from "@/lib/et/hud/view";
import { Digits } from "../Digits";
import { SignIcon } from "../Signs";
import { WeaponIcon } from "../Weapons";
import { LiveBar } from "./Bar";
import css from "./Corners.module.scss";
import { useLive } from "./useLive";

/** The bar is full when the charge is enough for one use. */
const enough = ({ charge, chargeNeed }: Live) => (chargeNeed > 0 ? charge / chargeNeed : 1);
const heat = (live: Live) => live.heat;

export function Arms({ parts }: { parts: Pick<HudParts, "arms" | "live"> }) {
  const arms = useSource(parts.arms);
  if (!arms) return null;
  const { weapon, clip, reserve, other, low, grenades, charge, hot, cooking } = arms;
  return (
    <section className={css.gun} aria-label="Weapon">
      <div>
        <span className={css.weapon} data-cooking={cooking || undefined}>
          {cooking && <Fuse live={parts.live} />}
          {(weapon.twice ? [1, 2] : [1]).map((n) => (
            <WeaponIcon
              key={n}
              art={weapon.art}
              height={isShape(weapon.art) ? 25 : 30}
              {...(n === 1 ? { label: weapon.name } : {})}
            />
          ))}
          {hot && <LiveBar live={parts.live} of={heat} tone="low" className={css.heat} />}
        </span>
        {(grenades || clip !== null) && (
          <p className={css.line}>
            {grenades && (
              <span className={css.nades}>
                <WeaponIcon art={grenades.art} height={20} label="Hand grenades" />
                {grenades.count}
              </span>
            )}
            <Rounds clip={clip} other={other} reserve={reserve} low={low} />
          </p>
        )}
      </div>
      {charge && (
        <span className={css.charge} data-ready={charge.ready || undefined}>
          <SignIcon
            sign={charge.ready ? charge.sign : charge.waits}
            size={20}
            label={charge.ready ? "Charged" : "Charges"}
          />
          <LiveBar upright live={parts.live} of={enough} tone={charge.ready ? "ready" : "soft"} />
        </span>
      )}
    </section>
  );
}

const Rounds = ({ clip, other, reserve, low }: Pick<ArmsView, "clip" | "other" | "reserve" | "low">) =>
  clip !== null && (
    <span className={css.ammo} data-low={low || undefined}>
      {other !== null && (
        <strong className={css.other}>
          <Digits of={other} />
        </strong>
      )}
      <strong>
        <Digits of={clip} />
      </strong>
      {reserve !== null && (
        <em>
          <Digits of={reserve} />
        </em>
      )}
    </span>
  );

/** Whole seconds until the grenade in the hand goes off. */
function Fuse({ live }: { live: Source<Live> }) {
  const text = useRef<HTMLElement>(null);
  useLive(() => {
    const next = String(Math.ceil(live.get().grenade / 1000));
    if (text.current && text.current.textContent !== next) text.current.textContent = next;
  }, live);
  return <b ref={text} className={css.fuse} />;
}
