// What Tournament's HUD has of its own (design/quake3-duel-hud.html, B2 On the edge): the match as a line along the very top
// of the picture, with a mark for every frag where it happened, and the scores and the clock in one small box under it.
// Gold is the player's, or that of the one they watch, and red is the other's.
import type { CSSProperties } from "react";
import { matchLine, recordOf, standingOf, suddenDeath, turnOf } from "@/lib/quake3/hud/duel";
import type { HudState } from "@/lib/quake3/hud/match";
import { WEAPON_NAMES } from "@/lib/quake3/hud/names";
import css from "./Duel.module.scss";
import { Face } from "./Face";
import { Icon } from "./icons";
import { clockText, type Part, useDuel, useFresh, useHud } from "./read";

/** The card with both faces comes this long before the match. */
export const COUNTDOWN_S = 5;
/** The newest frag shows its weapon this long, then it is a mark like the rest. */
const NEWEST_MS = 4000;

const nameOf = (players: HudState["players"], client: number | undefined) =>
  (client === undefined ? undefined : players.get(client)?.name) ?? "A player";
const weaponName = (cause: string) => WEAPON_NAMES[cause as keyof typeof WEAPON_NAMES] ?? cause;

/** The line. In the scoreboard, `whole`, every frag has its weapon. */
export function MatchLine({ whole = false, ...part }: Part & { whole?: boolean }) {
  const story = useHud(part, (s) => s.story);
  const players = useHud(part, (s) => s.players);
  const played = useHud(part, (s) => s.played);
  const rules = useHud(part, (s) => s.rules);
  const { left } = useDuel(part);
  const fresh = useFresh(story.at(-1)?.at, NEWEST_MS);
  const { now, marks } = matchLine({ ...part.link.store.get(), story, played, rules }, left?.client ?? null);
  return (
    <ol className={css.line} data-whole={whole || undefined} style={along(now)} aria-label="The match so far">
      {marks.map(({ id, seconds, side, killer, victim, cause, along: at }, i) => {
        const pictured = whole || (fresh && i === marks.length - 1);
        const how =
          killer === null ? `${nameOf(players, victim)} died` : `${nameOf(players, killer)}, ${weaponName(cause)}`;
        return (
          <li key={id} data-side={side} data-pictured={pictured || undefined} style={along(at)}>
            {pictured ? <Icon name={cause} /> : null}
            <span className={css.said}>
              {clockText(seconds)}: {how}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
const along = (part: number) => ({ "--along": `${(part * 100).toFixed(2)}%` }) as CSSProperties;

export function DuelTop(part: Part) {
  const { left, right } = useDuel(part);
  const players = useHud(part, (s) => s.players);
  const watching = useHud(part, (s) => s.phase === "watching");
  const clock = useHud(part, (s) => s.clock);
  const timed = useHud(part, (s) => (s.rules?.minutes ?? 0) > 0);
  const frags = useHud(part, (s) => s.rules?.frags ?? 0);
  const warm = useHud(part, (s) => s.warmup !== null);
  const over = useHud(part, (s) => s.phase === "over");
  const sudden = useHud(part, suddenDeath);
  const under = over
    ? "match over"
    : sudden !== null
      ? "sudden death"
      : frags > 0
        ? `first to ${frags}`
        : timed
          ? "left"
          : "played";
  const time = sudden !== null ? `+${clockText(sudden)}` : clock === null ? "–:––" : clockText(clock);
  return (
    <>
      {!warm && (
        <div className={css.edge}>
          <MatchLine link={part.link} />
        </div>
      )}
      <div className={css.score}>
        {!warm && left && (
          <p data-side="left">
            {watching && <span>{nameOf(players, left.client)}</span>}
            <b>{left.score}</b>
          </p>
        )}
        <div
          className={css.clock}
          data-sudden={sudden !== null || undefined}
          role="timer"
          aria-label={sudden !== null ? "Time past the limit" : timed ? "Time left" : "Time played"}
        >
          <b>{warm ? "Warm-up" : time}</b>
          {!warm && <small>{under}</small>}
        </div>
        {!warm && right && (
          <p data-side="right">
            <b>{right.score}</b>
            {watching && <span>{nameOf(players, right.client)}</span>}
          </p>
        )}
      </div>
      {sudden !== null && sudden < SUDDEN_S && !over && (
        <div className={css.word} role="status">
          <b>Sudden death</b>
          <p>The next frag wins</p>
        </div>
      )}
    </>
  );
}
/** The words in the middle leave the picture again; the clock keeps saying it. */
const SUDDEN_S = 4;

/** Both of them, face to face, for the last seconds before the match. */
export function Countdown(part: Part) {
  const { left, right } = useDuel(part);
  const players = useHud(part, (s) => s.players);
  const seconds = useHud(part, (s) => s.warmup);
  const minutes = useHud(part, (s) => s.rules?.minutes ?? 0);
  const side = (client: number | undefined, name: "left" | "right") => {
    const player = client === undefined ? undefined : players.get(client);
    return (
      <div data-side={name}>
        <Face link={part.link} head={player?.head} />
        <p>
          <b>{player?.name}</b>
          {player && recordOf(player)}
        </p>
      </div>
    );
  };
  return (
    <section className={css.countdown} aria-label="The next match">
      {side(left?.client, "left")}
      <p role="timer">
        Starts in <b>{seconds}</b>
        {minutes > 0 && `${minutes} minutes`}
      </p>
      {side(right?.client, "right")}
    </section>
  );
}

export function NoOpponent() {
  return (
    <div className={css.alone}>
      <b>Waiting for an opponent</b>
      <p>
        The match starts when someone joins. <kbd>Esc</kbd> to copy an invite link
      </p>
    </div>
  );
}

/** When the armour and the mega health the player took are back. What the opponent took stays theirs to know. */
export function Returning(part: Part) {
  const returning = useHud(part, (s) => s.returning);
  if (returning.length === 0) return null;
  return (
    <ul className={css.returning} aria-label="Items you took, until they are back">
      {returning.map(({ id, item, seconds }) => (
        <li key={id} data-kind={item.kind}>
          <Icon name={item.kind} />
          <span>{item.name}</span>
          <b>{seconds}</b>
        </li>
      ))}
    </ul>
  );
}

/** How the match stands, for the card of a frag. */
export function DuelStanding(part: Part) {
  const duel = useDuel(part);
  const players = useHud(part, (s) => s.players);
  const own = useHud(part, (s) => s.phase !== "watching");
  return <>{standingOf(duel, nameOf(players, duel.left?.client), nameOf(players, duel.right?.client), own)}</>;
}

export function DuelWatching(part: Part) {
  const watched = useHud(part, (s) => (s.follows === null ? null : nameOf(s.players, s.follows)));
  const turn = useHud(part, turnOf);
  return (
    <p className={css.turn}>
      {watched ? (
        <>
          Watching <b>{watched}</b>.
        </>
      ) : (
        <>
          <kbd>Click</kbd> to see through a player’s eyes.
        </>
      )}{" "}
      {turn}
    </p>
  );
}
