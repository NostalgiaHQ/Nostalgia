"use client";

// While we have no body: when we come back and as what, who killed us with what, or whom we watch.
import type { FrontLink } from "@/lib/game/dod/attach";
import { isSide } from "@/lib/game/dod/classes";
import { className, waiting } from "@/lib/game/dod/state";
import { deathBy } from "@/lib/game/dod/weapons";
import { useStore } from "@/lib/game/match/useMatch";
import { useTick } from "./useTick";
import css from "./Front.module.scss";

const men = (count: number) => (count === 1 ? "1 man" : `${count} men`);
const article = (name: string) => (/^[AEIOU]/.test(name) ? "an" : "a");

function ComingBack({ link }: { link: FrontLink }) {
  const { front } = link;
  const waveAt = useStore(front, (f) => f.waveAt);
  const us = useStore(front, (f) => f.numbers.team);
  const waves = useStore(front, (f) => !isSide(f.numbers.team) || f.waves[f.numbers.team]);
  const others = useStore(front, (f) => Math.max(0, waiting(f, f.numbers.team) - 1));
  const soldier = useStore(front, (f) => className(f.numbers.playerClass));
  const now = useTick(waveAt !== null, 200);
  if (!isSide(us)) return null;
  const seconds = waveAt === null ? null : Math.max(0, Math.ceil((waveAt - now) / 1000));
  const as = [others > 0 && `with ${men(others)}`, soldier && `as ${article(soldier)} ${soldier}`].filter(Boolean);
  return (
    <>
      {seconds !== null ? (
        <>
          <span className={css.backIn}>Back in</span>
          <b className={css.countdown} role="timer">
            {seconds}
          </b>
        </>
      ) : (
        <span className={css.backIn}>{waves ? "Back with the next men" : "Out until the next round"}</span>
      )}
      {as.length > 0 && <span>{as.join(", ")}</span>}
    </>
  );
}

function KilledBy({ link }: { link: FrontLink }) {
  const { front, players } = link;
  const killer = useStore(front, (f) => f.killer);
  const team = useStore(front, (f) => (killer ? f.standings[killer.player]?.team : undefined));
  if (!killer) return null;
  const name = players?.read().find((p) => p.index === killer.player)?.name;
  const rest = [
    deathBy(killer.weapon).name,
    name && killer.metres !== null && `${killer.metres} m`,
    name && killer.health !== null && killer.health > 0 && `${killer.health} health left`,
  ].filter(Boolean);
  return (
    <span className={css.killedBy}>
      {name && <b className={team === 1 ? css.allies : team === 2 ? css.axis : undefined}>{name}</b>}
      {rest.map((part) => (
        <span key={String(part)}>{part}</span>
      ))}
    </span>
  );
}

export function FrontDead({ link }: { link: FrontLink }) {
  const { front, players } = link;
  const watched = useStore(front, (f) => (f.numbers.observing !== 0 ? f.numbers.watched : 0));
  const us = useStore(front, (f) => f.numbers.team);
  // In Realism the fallen see nothing to watch.
  const realism = useStore(front, (f) => f.realism);
  const name = watched > 0 ? players?.read().find((p) => p.index === watched)?.name : undefined;
  return (
    <>
      <div className={css.dead} role="status">
        <ComingBack link={link} />
        {isSide(us) && <KilledBy link={link} />}
      </div>
      <div className={css.deadKeys}>
        {name && !(realism && isSide(us)) && (
          <span>
            Watching <b>{name}</b>
          </span>
        )}
        {isSide(us) ? (
          <span>
            <kbd>,</kbd> Change class
          </span>
        ) : (
          <span>
            <kbd>.</kbd> Choose a side
          </span>
        )}
        {!(realism && isSide(us)) && (
          <span>
            <kbd>Space</kbd> Watch the next man
          </span>
        )}
      </div>
    </>
  );
}
