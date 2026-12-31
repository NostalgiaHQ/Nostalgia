// The row along the top of the picture (design/openarena-hud.html, A Dials): the clock in the middle, and on either side of it
// whose match it is: the player and the best other one, the two of a Tournament, or both teams with a gauge for each player.
import type { ReactNode } from "react";
import { isElimination } from "@/lib/openarena/hud/match";
import { type Bench, goalOf, type Seat } from "@/lib/openarena/hud/sides";
import { suddenDeath } from "@/lib/quake3/hud/duel";
import { type Flag, isFlagGame } from "@/lib/quake3/hud/flags";
import { rivalOf } from "@/lib/quake3/hud/match";
import { placeName, WEAPON_NAMES } from "@/lib/quake3/hud/names";
import { SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { teamsOf, troubles } from "@/lib/quake3/hud/team";
import { Icon } from "../../quake3/hud/icons";
import { clockText, useDuel } from "../../quake3/hud/read";
import { Dial, DialFace } from "./Dial";
import { LOW_HEALTH } from "./levels";
import { MatchDial } from "./MatchDial";
import { type Part, useArena, useBenches } from "./read";
import css from "./Top.module.scss";

/** More on a side than this, and the gauges are smaller, clear of the kill feed. */
const MANY = 5;
/** The last seconds are gold. */
const HOT_S = 30;
const toward = (score: number, goal: number) => (goal > 0 ? score / goal : 1);

function Clock(part: Part) {
  const clock = useArena(part, (s) => s.clock);
  const warm = useArena(part, (s) => s.warmup !== null);
  const rounds = useArena(part, (s) => isElimination(s.rules));
  const limit = useArena(part, (s) => (s.rules?.minutes ?? 0) * 60);
  const round = useArena(part, (s) => s.round?.seconds ?? 0);
  const length = rounds ? round : limit;
  const timed = length > 0;
  const hot = !warm && timed && clock !== null && clock <= HOT_S;
  return (
    <div role="timer" aria-label={warm ? "Warm-up" : timed ? "Time left" : "Time played"}>
      <Dial
        size={66}
        share={warm || !timed || clock === null ? 1 : clock / length}
        tone={hot ? "gold" : "cream"}
        needle
      >
        <span className={css.time} data-hot={hot || undefined}>
          {warm ? "Warm-up" : clock === null ? "–:––" : clockText(clock)}
        </span>
      </Dial>
    </div>
  );
}

/** Free for All: the player, and the best of the others: who leads, or who is next behind. */
export function RaceTop(part: Part) {
  const players = useArena(part, (s) => s.players);
  const self = useArena(part, (s) => s.self);
  const plays = useArena(part, (s) => s.phase !== "watching");
  const score = useArena(part, (s) => s.score);
  const place = useArena(part, (s) => s.place);
  const goal = useArena(part, goalOf);
  // One value, so that the selector gives the same one while nothing changed.
  const rival = useArena(part, (s) => {
    const found = rivalOf(s);
    return found && `${found.client ?? ""} ${found.score}`;
  });
  const [client, best] = rival?.split(" ") ?? [];
  const other = client ? players.get(Number(client)) : undefined;
  return (
    <div className={css.top}>
      <div className={css.side} role="group" aria-label={plays ? `You are ${placeName(place)}` : undefined}>
        {plays && (
          <>
            <Dial size={46} share={toward(score, goal)} tone="gold">
              <DialFace link={part.link} head={players.get(self)?.head} />
            </Dial>
            <b>{score}</b>
          </>
        )}
      </div>
      <Clock link={part.link} />
      <div className={css.side} role="group" aria-label={other?.name ?? "The leader"}>
        {rival && (
          <>
            <b>{best}</b>
            <Dial size={46} share={toward(Number(best), goal)} tone="red">
              <DialFace link={part.link} head={other?.head} />
            </Dial>
          </>
        )}
      </div>
    </div>
  );
}

/** Tournament: the match round the clock, between the two of them. */
export function DuelTop(part: Part) {
  const { left, right } = useDuel(part);
  const players = useArena(part, (s) => s.players);
  const watching = useArena(part, (s) => s.phase === "watching");
  const warm = useArena(part, (s) => s.warmup !== null);
  const clock = useArena(part, (s) => s.clock);
  const timed = useArena(part, (s) => (s.rules?.minutes ?? 0) > 0);
  const sudden = useArena(part, suddenDeath);
  if (warm) return <p className={css.only}>Warm-up</p>;
  const one = (side: typeof left, tone: "gold" | "red"): readonly ReactNode[] => {
    if (!side) return [];
    const player = players.get(side.client);
    return [
      watching && (
        <span key="name" className={css.name}>
          {player?.name}
        </span>
      ),
      <Dial key="face" size={46} share={1} tone={tone}>
        <DialFace link={part.link} head={player?.head} />
      </Dial>,
      <b key="score">{side.score}</b>,
    ];
  };
  return (
    <div className={css.top}>
      <div className={css.side}>{one(left, "gold")}</div>
      <div role="timer" aria-label={sudden !== null ? "Time past the limit" : timed ? "Time left" : "Time played"}>
        <MatchDial link={part.link} size={98} left={left?.client ?? null} sudden={sudden !== null}>
          <span className={css.time} data-sudden={sudden !== null || undefined}>
            {sudden !== null ? `+${clockText(sudden)}` : clock === null ? "–:––" : clockText(clock)}
          </span>
        </MatchDial>
      </div>
      <div className={css.side}>{one(right, "red").toReversed()}</div>
    </div>
  );
}

/** A match between teams: everyone has a gauge, or with flags each side has its flag. */
export function TeamsTop(part: Part) {
  const { own, left, right } = useBenches(part);
  const flags = useArena(part, (s) => isFlagGame(s.rules));
  // One in trouble has their place on the map under the row. In a round of Elimination everyone fights on one spot.
  const hurt = useArena(part, (s) =>
    flags || isElimination(s.rules) ? "" : troubles(teamsOf(s)).slice(0, 2).join(" · "),
  );
  const many = Math.max(left.seats.length, right.seats.length) > MANY;
  const size = many ? 34 : 46;
  const bench = (side: Bench, mine: boolean) =>
    flags ? (
      <FlagState link={part.link} side={side.side} />
    ) : (
      <Seats link={part.link} bench={side} own={mine} size={size} />
    );
  return (
    <>
      <div className={css.top} data-many={many || undefined}>
        <div className={css.side} data-side={left.side}>
          {bench(left, own !== null)}
          <b aria-label={`${SIDE_NAMES[left.side]}: ${left.score}`}>{left.score}</b>
        </div>
        <Clock link={part.link} />
        <div className={css.side} data-side={right.side}>
          <b aria-label={`${SIDE_NAMES[right.side]}: ${right.score}`}>{right.score}</b>
          {bench(right, false)}
        </div>
      </div>
      {hurt && <p className={css.trouble}>{hurt}</p>}
    </>
  );
}

function Seats({ bench: { side, seats }, own, size, link }: Part & { bench: Bench; own: boolean; size: number }) {
  const rounds = useArena({ link }, (s) => isElimination(s.rules));
  const alive = seats.filter(({ out }) => !out).length;
  return (
    <>
      <ul className={css.seats} aria-label={own ? `Your team, ${SIDE_NAMES[side]}` : SIDE_NAMES[side]}>
        {seats.map((seat) => (
          <li key={seat.client} data-out={seat.out || undefined}>
            <Dial size={size} {...gaugeOf(seat)}>
              <DialFace link={link} head={seat.head} />
              {!rounds && !seat.out && seat.weapon && <Icon name={seat.weapon} />}
            </Dial>
            <span className={css.said}>{sayOf(seat)}</span>
          </li>
        ))}
      </ul>
      {/* In a narrow window, instead of the gauges. */}
      {rounds && <span className={css.alive}>{alive} alive</span>}
    </>
  );
}
/** Health starts at 100 and may go on to 200: past 125, as in Elimination, the gauge is full. */
const FULL_SEAT = 125;
const gaugeOf = ({ health, out }: Seat) =>
  out
    ? { share: 0, tone: "red" as const }
    : health === null
      ? { share: 1, tone: "red" as const }
      : { share: health / FULL_SEAT, tone: health <= LOW_HEALTH ? ("low" as const) : ("good" as const) };
const sayOf = ({ name, health, weapon, out }: Seat): string =>
  [name, out ? "out" : health !== null && `${health} health`, !out && weapon && WEAPON_NAMES[weapon]]
    .filter(Boolean)
    .join(", ");

function FlagState({ side, link }: Part & { side: "red" | "blue" }) {
  const said = useArena({ link }, (s) =>
    flagSays(s.flags[side], s.self, (client) => s.players.get(client)?.name, s.snap?.time),
  );
  return (
    <span className={css.flag} aria-label={`${SIDE_NAMES[side]} flag: ${said}`}>
      <Icon name="flag" />
      <span>{said}</span>
    </span>
  );
}
function flagSays(
  { at, by, until }: Flag,
  self: number,
  nameOf: (client: number) => string | undefined,
  time: number | undefined,
): string {
  if (at === "home") return "at home";
  if (at === "dropped") {
    return until === null || time === undefined
      ? "dropped"
      : `dropped, ${Math.max(0, Math.ceil((until - time) / 1000))}`;
  }
  return by === null ? "taken" : by === self ? "You" : (nameOf(by) ?? "taken");
}
