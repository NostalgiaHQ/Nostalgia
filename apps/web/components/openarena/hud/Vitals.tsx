// What the player has (design/openarena-hud.html, A Dials): their face in the gauge of their health, with the armour as the thin
// scale inside it, at the lower left; the shots left at the lower right, with the other weapons above.
import { isElimination } from "@/lib/openarena/hud/match";
import { FULL_HEALTH, loaded } from "@/lib/openarena/hud/dial";
import { heldFlag } from "@/lib/quake3/hud/flags";
import { HOLDABLE_NAMES, POWERUP_NAMES, WEAPON_NAMES } from "@/lib/quake3/hud/names";
import { SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { Icon } from "../../quake3/hud/icons";
import { Dial, DialFace } from "./Dial";
import { LOW_AMMO, LOW_HEALTH } from "./levels";
import { type Part, useArena } from "./read";
import css from "./Vitals.module.scss";

/** A player's face and health, or those of the one they watch. */
export function Vitals(part: Part) {
  const health = useArena(part, (s) => s.health);
  const armour = useArena(part, (s) => s.armour);
  const head = useArena(part, (s) => s.players.get(s.follows ?? s.self)?.head);
  const dead = health === 0;
  const low = health <= LOW_HEALTH;
  return (
    <div className={css.vitals} data-low={low || undefined} data-dead={dead || undefined}>
      <Dial
        size={132}
        share={health / FULL_HEALTH}
        second={armour / FULL_HEALTH}
        tone={low ? "low" : "good"}
        marks
        needle
      >
        <DialFace small link={part.link} head={head} />
      </Dial>
      {!dead && (
        <p>
          <b aria-label={`${health} health`}>{health}</b>
          <span data-none={armour === 0 || undefined} aria-label={`${armour} armour`}>
            <Icon name="armour" />
            {armour}
          </span>
        </p>
      )}
    </div>
  );
}

const shots = (ammo: number) => (ammo < 0 ? "∞" : ammo);

export function Gun(part: Part) {
  const weapon = useArena(part, (s) => s.weapon);
  const ammo = useArena(part, (s) => s.carried.find((one) => one.weapon === s.weapon)?.ammo ?? 0);
  const rounds = useArena(part, (s) => isElimination(s.rules));
  if (!weapon) return null;
  return (
    <div className={css.gun} data-kind={weapon}>
      <Dial size={132} share={loaded(weapon, ammo, rounds)} tone="kind" marks needle>
        <p data-low={(ammo >= 0 && ammo < LOW_AMMO) || undefined}>
          <Icon name={weapon} label={WEAPON_NAMES[weapon]} />
          <b>{shots(ammo)}</b>
        </p>
      </Dial>
    </div>
  );
}

/** Every other weapon the player carries, with its shots. */
export function Rack(part: Part) {
  const carried = useArena(part, (s) => s.carried);
  const held = useArena(part, (s) => s.weapon);
  const others = carried.filter(({ weapon }) => weapon !== held);
  if (others.length === 0) return null;
  return (
    <ul className={css.rack} aria-label="Your other weapons">
      {others.map(({ weapon, ammo }) => (
        <li key={weapon} data-empty={ammo === 0 || undefined}>
          <Icon name={weapon} label={WEAPON_NAMES[weapon]} />
          <b>{shots(ammo)}</b>
        </li>
      ))}
    </ul>
  );
}

/** What the player has for a while: power-ups with their seconds, something to use, and a flag. */
export function Carries(part: Part) {
  const powerups = useArena(part, (s) => s.powerups);
  const holdable = useArena(part, (s) => s.holdable);
  const flag = useArena(part, heldFlag);
  if (powerups.length === 0 && !holdable && !flag) return null;
  return (
    <ul className={css.carries}>
      {powerups.map(({ kind, seconds }) => (
        <li key={kind}>
          <Icon name={kind} label={POWERUP_NAMES[kind]} />
          {seconds}
        </li>
      ))}
      {holdable && (
        <li>
          <Icon name={holdable} label={HOLDABLE_NAMES[holdable]} />
        </li>
      )}
      {flag && (
        <li data-side={flag}>
          <Icon name="flag" label={`The ${SIDE_NAMES[flag].toLowerCase()} flag`} />
        </li>
      )}
    </ul>
  );
}
