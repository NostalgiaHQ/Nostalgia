"use client";

// The top of Day of Defeat's screen: both sides' scores around the map's points, each filled in its owner's colour, and
// the clock under them. In Team Deathmatch, which has no points, the kills that win stand there.
import type { FrontLink } from "@/lib/game/dod/attach";
import { isSide } from "@/lib/game/dod/classes";
import { done, type Point, type PointName } from "@/lib/game/dod/flags";
import { SIDE_NAMES } from "@/lib/game/dod/board";
import { clockSeconds, clockText } from "@/lib/game/dod/state";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import { pointSign, SignIcon } from "./signs";
import { useTick } from "./useTick";
import css from "./Front.module.scss";

const sideClass = (team: number) => (team === 1 ? css.allies : team === 2 ? css.axis : css.nobody);

const RING = 2 * Math.PI * 17;

function Pip({ point, name, now }: { point: Point; name: PointName | undefined; now: number }) {
  const { owner, taking, sign } = point;
  const held = isSide(owner) ? `held by the ${SIDE_NAMES[owner]}` : "held by nobody";
  const losing = taking ? `, the ${SIDE_NAMES[taking.side]} are taking it` : "";
  return (
    <span
      className={`${css.pip} ${sideClass(owner)}`}
      data-own={isSide(owner) || undefined}
      role="img"
      aria-label={`${name?.title ?? "Flag"}, ${held}${losing}`}
    >
      <SignIcon sign={pointSign(sign, owner)} />
      {taking && (
        <svg className={`${css.pipRing} ${sideClass(taking.side)}`} viewBox="0 0 38 38" aria-hidden="true">
          <circle cx="19" cy="19" r="17" strokeDasharray={`${RING * done(taking, now)} ${RING}`} />
        </svg>
      )}
    </span>
  );
}

export function FrontTop({ link }: { link: FrontLink }) {
  const { store, front } = link;
  const points = useStore(front, (f) => f.points);
  const teams = useMatch(store, (s) => s.teams);
  const clock = useStore(front, (f) => f.clock);
  const numbers = useStore(front, (f) => f.numbers);
  const killLimit = useStore(front, (f) => f.killLimit);
  const now = useTick(clock?.runs === true || points.some((it) => it.taking), 200);
  const names = link.names();
  const seconds = clockSeconds({ ...front.get(), clock, numbers }, now);
  return (
    <div className={css.top}>
      <div className={css.score}>
        <span className={css.allies} aria-label={`Allies: ${teams.T}`}>
          {teams.T}
        </span>
        {points
          .filter((it) => it.visible)
          .map((it) => (
            <Pip key={it.id} point={it} name={names.get(it.id)} now={now} />
          ))}
        {killLimit !== null && <span className={css.goal}>{killLimit > 0 ? `first to ${killLimit}` : "kills"}</span>}
        <span className={css.axis} aria-label={`Axis: ${teams.CT}`}>
          {teams.CT}
        </span>
      </div>
      {seconds !== null && (
        <span className={css.clock} role="timer">
          {clockText(seconds)}
        </span>
      )}
    </div>
  );
}
