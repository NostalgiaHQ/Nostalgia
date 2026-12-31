"use client";

// The fireteam above the player's own numbers: its name, and for each mate a face by class in a round health bar, with
// name, health and weapon under it.
import { CLASSES } from "@/lib/et/hud/classes";
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { MateView } from "@/lib/et/hud/view";
import type { Side } from "@/lib/et/hud/classes";
import { Face } from "../Faces";
import { SignIcon } from "../Signs";
import { WeaponIcon } from "../Weapons";
import css from "./Fireteam.module.scss";
import { mateName } from "./measure";

export function Fireteam({ parts }: { parts: Pick<HudParts, "fireteam" | "own"> }) {
  const team = useSource(parts.fireteam);
  const side = useSource(parts.own)?.side ?? "allies";
  if (!team) return null;
  const { name, closed, mates } = team;
  return (
    <section className={css.fireteam} aria-label={`Fireteam ${name}`}>
      <p>
        {closed && <SignIcon sign="lock" size={12} label="Private" />}
        Fireteam {name}
      </p>
      {mates.length > 0 && (
        <ul>
          {mates.map((mate) => (
            <Mate key={mate.client} mate={mate} side={side} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** What stands at the top of a face: only what matters most now. */
const markOf = ({ carries, disguised, shielded, leads }: MateView) =>
  carries
    ? ({ sign: "documents", label: "Carries the papers" } as const)
    : disguised
      ? ({ sign: "disguise", label: "In disguise" } as const)
      : shielded
        ? ({ sign: "shield", label: "Can't be hurt for a moment" } as const)
        : leads
          ? ({ sign: "star", label: "Leads the fireteam" } as const)
          : null;

function Mate({ mate, side }: { mate: MateView; side: Side }) {
  const { name, cls, next, state, health, share, low, weapon, calls, picked, stalls, square } = mate;
  const mark = markOf(mate);
  return (
    <li
      className={css.mate}
      data-state={state}
      data-low={(low && state === "up") || undefined}
      data-picked={picked || undefined}
    >
      <span className={css.disc}>
        <Face cls={cls} side={side} className={css.face} />
        <svg className={css.ring} viewBox="0 0 60 60" aria-hidden="true">
          <circle cx="30" cy="30" r="26" />
          <circle cx="30" cy="30" r="26" />
          {share > 0 && (
            <circle cx="30" cy="30" r="26" pathLength="100" strokeDasharray={`${Math.round(share * 100)} 100`} />
          )}
        </svg>
        {state === "wounded" && <SignIcon sign="medic" size={26} className={css.help} />}
        {state === "waits" && <SignIcon sign="reinforcements" size={26} className={css.help} />}
        {calls && (
          <i className={css.calls}>
            <SignIcon sign={calls} size={14} label="Calls" />
          </i>
        )}
        {mark && (
          <i className={css.mark} data-mark={mark.sign}>
            <SignIcon sign={mark.sign} size={11} label={mark.label} />
          </i>
        )}
        {square && <i className={css.square}>{square.replace(" ", "")}</i>}
        {next && (
          <i className={css.next}>
            <SignIcon sign={next} size={12} label={`${CLASSES[next].name} from the next start on`} />
          </i>
        )}
        <i className={css.job}>
          <SignIcon sign={cls} size={13} label={CLASSES[cls].name} />
        </i>
      </span>
      <Name name={name} />
      <span className={css.more}>
        <em>{state === "wounded" ? "down" : state === "waits" ? "waits" : (health ?? "–")}</em>
        {stalls ? (
          <SignIcon sign="clock" size={12} label="Bad connection" className={css.stalls} />
        ) : (
          weapon && state !== "waits" && <WeaponIcon art={weapon.art} height={10} label={weapon.name} />
        )}
      </span>
    </li>
  );
}

/** A long name gets smaller letters, then two lines; dots are the last way (lib/et/hud/fit.ts). */
function Name({ name }: { name: string }) {
  const { lines, size } = mateName(name);
  return (
    <b className={css.name} style={{ fontSize: size }} title={name}>
      {lines.map((line, i) => (
        <span key={i}>{line}</span>
      ))}
    </b>
  );
}
