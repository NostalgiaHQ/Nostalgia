"use client";

// Wounded on the ground: who did it, how near a medic is, and what giving up brings. Where lives are counted giving up
// takes a held key, so that nobody loses a life by a jump.
import { asClock } from "@/lib/et/hud/clock";
import type { DownView } from "@/lib/et/hud/view";
import { MEDIC_CALL } from "@/lib/et/hud/voice";
import { PAGE_KEYS } from "@/lib/et/keys";
import { SignIcon } from "../Signs";
import { WeaponIcon } from "../Weapons";
import { JUMP_KEY, Key, KeyAt } from "../Key";
import css from "./Middle.module.scss";
import { Who } from "./Who";

/** `givingUp`: the key is held where it has to be (the session says so). */
export function Down({ down, givingUp }: { down: DownView; givingUp: boolean }) {
  const { by, weapon, words, medic } = down;
  return (
    <div className={css.down} role="status">
      <p className={css.by}>
        {by ? (
          <>
            <Who who={by} />
            <WeaponIcon art={weapon.art} height={17} label={weapon.name} />
            <span>{words}</span>
          </>
        ) : (
          <>
            <WeaponIcon art={weapon.art} height={17} />
            <span>You {words}</span>
          </>
        )}
      </p>
      <p className={css.medic} data-none={!medic || undefined}>
        <SignIcon sign="medic" size={23} />
        {medic ? (
          <>
            <span>Wait for</span>
            <b>{medic.name}</b>
            <span>{medic.metres} m</span>
          </>
        ) : (
          <span>No medic is near</span>
        )}
        <span className={css.call}>
          <KeyAt at={PAGE_KEYS.voice} />
          {MEDIC_CALL.map((digit) => (
            <Key key={digit}>{digit}</Key>
          ))}
          Call
        </span>
      </p>
      <GiveUp down={down} givingUp={givingUp} />
    </div>
  );
}

function GiveUp({ down: { giveUp, wave, lives }, givingUp }: { down: DownView; givingUp: boolean }) {
  if (giveUp === "never") return <p className={css.give}>Your last life. Only a medic brings you back.</p>;
  const back = wave !== null && <b>{asClock(wave)}</b>;
  // The server lets nobody give up in the first moment.
  if (giveUp === "wait") return <p className={css.give}>{back && <span>Next start in {back}</span>}</p>;
  return (
    <p className={css.give} data-held={givingUp || undefined}>
      {giveUp === "hold" && <span>Hold</span>}
      <KeyAt at={JUMP_KEY} filled={givingUp} />
      <span>Give up{back && ", back in"}</span>
      {back}
      {lives !== null && (
        <span className={css.lives}>
          {lives} {lives === 1 ? "life" : "lives"} left
        </span>
      )}
    </p>
  );
}
