"use client";

// Tower Defence in the HUD (design/tower-defence.html, the looks picked on 2027-01-01): the road ahead at the top in place
// of the score (W2), the wide banner as a wave comes, and as a match ends (A1), and our level in a ring beside our health,
// with what we just earned (X2). Building has its own screens (TdBuilder).
import { MATCH } from "@nostalgia/protocol/towerDefence";
import { type CSSProperties, Fragment } from "react";
import type { Pictures } from "@/lib/game/model/pictures";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { GAIN_MS } from "@/lib/game/td/feed";
import { comersOf, countdown, progressOf, roadFrom } from "@/lib/game/td/road";
import { useShowing } from "../overlay/useShowing";
import { ClockIcon, Face, Gem, useNow } from "./parts";
import css from "./Td.module.scss";

type Props = { store: MatchStore; pictures: Pictures | undefined };

/** The time left to build, and how many are ready when there is more than one of us. */
function BuildClock({ store }: { store: MatchStore }) {
  const me = useMatch(store, (s) => s.td?.me ?? null);
  const now = useNow(250, me?.endsAt != null);
  const left = countdown(me?.endsAt ?? null, now);
  if (!me || left === null) return null;
  return (
    <div className={css.roadEnd} data-soon={left <= "0:05" || undefined}>
      <ClockIcon />
      <span>{left}</span>
      {me.players > 1 && (
        <small>
          {me.readyCount}/{me.players} ready
        </small>
      )}
    </div>
  );
}

/** The crystal's lives, the wave we are in and the four after it, and the time. */
export function TdRoad({ store, pictures }: Props) {
  const lives = useMatch(store, (s) => s.td?.lives ?? 0);
  const wave = useMatch(store, (s) => s.td?.wave ?? 0);
  const phase = useMatch(store, (s) => s.td?.phase);
  const left = useMatch(store, (s) => Object.keys(s.td?.creatures ?? {}).length);
  const [now, ...next] = roadFrom(wave);
  return (
    <div
      className={css.road}
      data-td-road=""
      aria-label={`Wave ${now!.wave} of ${MATCH.waves}. The crystal has ${lives} lives.`}
    >
      <div key={lives} className={`${css.roadEnd} ${css.lives}`} data-low={lives <= 5 || undefined}>
        <Gem />
        <span>{lives}</span>
      </div>
      <div className={`${css.stop} ${css.stopNow}`} data-boss={now!.boss || undefined}>
        <Face kind={now!.face} pictures={pictures} size={52} />
        <span>Wave {now!.wave}</span>
      </div>
      {next.map(({ wave: number, boss, face }) => (
        <Fragment key={number}>
          <hr />
          <div className={css.stop} data-boss={boss || undefined}>
            <Face kind={face} pictures={pictures} size={40} />
            <span>{boss ? `${number} · boss` : number}</span>
          </div>
        </Fragment>
      ))}
      {phase === "fight" ? (
        <div className={css.roadEnd} aria-label={`${left} creatures on the way`}>
          <b className={css.walking}>{left}</b>
          <small>on the way</small>
        </div>
      ) : (
        <BuildClock store={store} />
      )}
    </div>
  );
}

const BANNER_MS = 3200;

/** Who comes, for three seconds as a wave starts; and how a match ended, until the next one. */
export function TdBanner({ store, pictures }: Props) {
  const phase = useMatch(store, (s) => s.td?.phase);
  const wave = useMatch(store, (s) => s.td?.wave ?? 0);
  const since = useMatch(store, (s) => s.td?.since ?? null);
  const fresh = useShowing(since, BANNER_MS);
  if (phase === "won" || phase === "lost")
    return (
      <div className={css.banner} data-tone={phase} role="status">
        <b>{phase === "won" ? "Victory" : "The crystal is lost"}</b>
        <div className={css.comers}>
          {phase === "won" ? `All ${MATCH.waves} waves held` : `The creatures got through in wave ${wave}`}
        </div>
      </div>
    );
  if (phase !== "fight" || !fresh) return null;
  const comers = comersOf(wave);
  const boss = roadFrom(wave, 0)[0]!.boss;
  return (
    <div key={since} className={css.banner} data-tone={boss ? "boss" : "wave"} role="status">
      <b>Wave {wave}</b>
      <div className={css.comers}>
        {comers.map(({ kind, count, name, powers }) => (
          <span key={kind}>
            <Face kind={kind} pictures={pictures} size={44} />
            {count > 1 && `${count} `}
            {name}
            {powers.length > 0 && <em>{powers.join(", ")}</em>}
          </span>
        ))}
      </div>
    </div>
  );
}

/** What gets us out when we push and get nowhere. Esc would leave full screen, so it has a key of its own (lib/game/td/keys). */
export function TdStuck({ store }: { store: MatchStore }) {
  const stuck = useMatch(store, (s) => s.td?.me.stuck === true);
  if (!stuck) return null;
  return (
    <div className={css.stuck} role="status">
      <b>You are stuck</b>
      <span>
        Press <kbd>F</kbd> to get free
      </span>
    </div>
  );
}

/** Our level in a ring that closes as the next one nears, and what we earned just now beside it. */
export function TdLevel({ store }: { store: MatchStore }) {
  const experience = useMatch(store, (s) => s.td?.me.experience ?? 0);
  const gain = useMatch(store, (s) => s.td?.gain ?? null);
  const showing = useShowing(gain?.at ?? null, GAIN_MS);
  const { level, part } = progressOf(experience);
  return (
    <div className={css.level} style={{ "--part": part } as CSSProperties} aria-label={`Level ${level}`}>
      <span key={level} className={css.levelNumber}>
        {level}
      </span>
      {showing && gain && (
        <span key={gain.id} className={css.gain} aria-hidden="true">
          +{gain.amount}
        </span>
      )}
    </div>
  );
}
