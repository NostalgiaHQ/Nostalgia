"use client";

// The bottom corners: health over a thin line for stamina on the left; the grenades, the weapon in hand and its rounds on
// the right, with the weapon list over them while it is open.
import type { FrontLink } from "@/lib/game/dod/attach";
import { DEPLOY } from "@/lib/game/dod/client";
import { carried, grenades, rounds } from "@/lib/game/dod/state";
import { isThrown, weaponName } from "@/lib/game/dod/weapons";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import { SignIcon } from "./signs";
import css from "./Front.module.scss";

const LOW_HEALTH = 25;
const LOW_STAMINA = 25;

export function FrontVitals({ link }: { link: FrontLink }) {
  const health = useMatch(link.store, (s) => s.hud.health);
  const stamina = useStore(link.front, (f) => f.numbers.stamina);
  const share = (value: number) => ({ scale: `${Math.min(100, Math.max(0, value)) / 100} 1` });
  return (
    <div className={css.vitals} data-low={health <= LOW_HEALTH || undefined}>
      <b className={css.big} role="img" aria-label={`Health: ${health}`}>
        {health}
      </b>
      <i className={css.rule}>
        <i style={share(health)} />
      </i>
      <i
        className={`${css.rule} ${css.stamina}`}
        data-low={stamina <= LOW_STAMINA || undefined}
        role="img"
        aria-label={`Stamina: ${stamina}%`}
      >
        <i style={share(stamina)} />
      </i>
    </div>
  );
}

function WeaponList({ link }: { link: FrontLink }) {
  const selecting = useStore(link.front, (f) => f.numbers.selecting);
  const front = useStore(link.front, (f) => f);
  if (selecting === 0) return null;
  return (
    <ol className={css.weapons} aria-label="Weapons">
      {carried(front).map((id) => (
        <li key={id} data-on={id === selecting || undefined}>
          {weaponName(id)}
        </li>
      ))}
    </ol>
  );
}

export function FrontArms({ link }: { link: FrontLink }) {
  const front = useStore(link.front, (f) => f);
  const { weapon, heat, deployed } = front.numbers;
  const thrown = isThrown(weapon);
  const held = rounds(front);
  const more = thrown ? 0 : grenades(front);
  return (
    <div className={css.arms}>
      <WeaponList link={link} />
      {front.carrying && (
        <span className={css.carrying}>
          <SignIcon sign="carried" /> Carrying the objective
          <span>
            <kbd>J</kbd> drops it
          </span>
        </span>
      )}
      <div className={css.armsRow}>
        {more > 0 && (
          <span>
            {more} {more === 1 ? "grenade" : "grenades"}
          </span>
        )}
        <span>
          {weaponName(weapon)}
          {deployed === DEPLOY.down && <small>Resting</small>}
        </span>
        {held && (
          <span className={css.big}>
            {held.clip ?? held.reserve}
            {held.clip !== null && <small> / {held.reserve}</small>}
          </span>
        )}
      </div>
      {heat > 0 && (
        <i className={`${css.rule} ${css.heat}`} role="img" aria-label={`Barrel: ${heat}% hot`}>
          <i style={{ scale: `${Math.min(100, heat) / 100} 1` }} />
        </i>
      )}
    </div>
  );
}
