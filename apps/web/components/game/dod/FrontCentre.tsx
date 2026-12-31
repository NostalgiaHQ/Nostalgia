"use client";

// What Day of Defeat shows around the middle of the picture: the crosshair, as wide as the weapon scatters; who we aim
// at; the point being taken; and what to do with a machine gun that isn't resting on anything.
import type { FrontLink } from "@/lib/game/dod/attach";
import { isSide } from "@/lib/game/dod/classes";
import { DEPLOY } from "@/lib/game/dod/client";
import { done, isAt, pointAtWork, takingLine } from "@/lib/game/dod/flags";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import { useTick } from "./useTick";
import css from "./Front.module.scss";

const ARM = 7;

export function FrontAim({ link }: { link: FrontLink }) {
  const gap = useStore(link.front, (f) => f.numbers.crosshair);
  if (gap < 0) return null;
  const far = gap + ARM;
  return (
    <svg className={css.aim} viewBox="-100 -100 200 200" aria-hidden="true">
      {(["aimEdge", "aimLine"] as const).map((line) => (
        <path
          key={line}
          className={css[line]}
          d={`M0 ${-far}V${-gap}M0 ${gap}V${far}M${-far} 0H${-gap}M${gap} 0H${far}`}
        />
      ))}
    </svg>
  );
}

/** The name of a player under the crosshair, and a teammate's health. */
export function AimedAt({ link }: { link: FrontLink }) {
  const { store, front, players } = link;
  const at = useStore(front, (f) => f.numbers.aimedAt);
  const us = useStore(front, (f) => f.numbers.team);
  const team = useStore(front, (f) => (at > 0 ? f.standings[at]?.team : undefined));
  const health = useStore(front, (f) => f.aimedHealth);
  const dead = useMatch(store, (s) => at > 0 && s.players[at]?.dead === true);
  const name = at > 0 && !dead ? players?.read().find((p) => p.index === at)?.name : undefined;
  if (!name) return null;
  return (
    <span className={css.aimedAt}>
      <b className={team === 1 ? css.allies : team === 2 ? css.axis : undefined}>{name}</b>
      {team === us && health > 0 && <span>{health}</span>}
    </span>
  );
}

export function AtWork({ link }: { link: FrontLink }) {
  const { front } = link;
  const us = useStore(front, (f) => f.numbers.team);
  const points = useStore(front, (f) => f.points);
  const now = useTick(
    points.some((it) => it.taking || it.crew),
    100,
  );
  const point = pointAtWork(points, us, (it) => isAt(it, link.map().us));
  const spot = useStore(front, (f) => f.numbers.deployed === DEPLOY.spot);
  if (!point)
    return spot ? (
      <p className={css.work}>
        <span>Right mouse button rests the gun here</span>
      </p>
    ) : null;
  const { taking } = point;
  const side = taking?.side ?? point.crew?.side;
  return (
    <div className={css.work} role="status">
      <span className={isSide(us) && side !== us ? css.warn : undefined}>
        {takingLine(point, link.names().get(point.id), us)}
      </span>
      {taking && (
        <i className={`${css.rule} ${taking.side === 1 ? css.allies : css.axis}`}>
          <i style={{ scale: `${done(taking, now)} 1` }} />
        </i>
      )}
    </div>
  );
}
