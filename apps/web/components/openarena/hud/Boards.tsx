// The scoreboards (design/openarena-hud.html, A Dials), held open with Tab and left open when the match is over: every player of
// a Free for All, both teams, or the whole of a Tournament round its clock.
import type { ReactNode } from "react";
import { type ArenaState, isBot, isElimination, modeOf, roundNumber } from "@/lib/openarena/hud/match";
import { goalOf } from "@/lib/openarena/hud/sides";
import { queueOf } from "@/lib/quake3/hud/duel";
import { isFlagGame } from "@/lib/quake3/hud/flags";
import type { Medal } from "@/lib/quake3/hud/names";
import { isTeamGame, otherSide, type Row, type Side, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { ownSide, scoreOf, winnerOf } from "@/lib/quake3/hud/team";
import { Face } from "../../quake3/hud/Face";
import { MEDAL_NAMES, MedalIcon } from "../../quake3/hud/icons";
import { clockText, useDuel } from "../../quake3/hud/read";
import css from "./Boards.module.scss";
import { Dial, DialFace } from "./Dial";
import { MatchDial } from "./MatchDial";
import { type Part, useArena } from "./read";

const TITLES = {
  oaffa: "Free for All",
  oaduel: "Tournament",
  oatdm: "Team Deathmatch",
  oactf: "Capture the Flag",
  oaelim: "Elimination",
} as const;

type Column = { name: string; cell: (row: Row, bot: boolean) => ReactNode };
const MEDALS: readonly Medal[] = ["excellent", "impressive", "humiliation"];
const medalsOf = ({ medals }: Row): number => MEDALS.reduce((sum, medal) => sum + medals[medal], 0);
const PING: Column = { name: "Ping", cell: ({ ping }, bot) => (bot ? "bot" : ping < 0 ? "Joining" : ping) };
const ACCURACY: Column = { name: "Accuracy", cell: ({ accuracy }) => `${accuracy}%` };
const FRAGS: Column = { name: "Frags", cell: ({ score }) => score };
const count = (name: string, medal: Medal): Column => ({ name, cell: ({ medals }) => medals[medal] || "–" });
const ALONE: readonly Column[] = [FRAGS, ACCURACY, { name: "Minutes", cell: ({ minutes }) => minutes }, PING];
const TEAMS: readonly Column[] = [
  FRAGS,
  {
    name: "Medals",
    cell: (row) => (
      <>
        {MEDALS.filter((medal) => row.medals[medal] > 0).map((medal) => (
          <span key={medal} className={css.medal} title={MEDAL_NAMES[medal]}>
            <MedalIcon medal={medal} />
            {row.medals[medal]}
          </span>
        ))}
        <span className={css["sum-only"]}>{medalsOf(row) || "–"}</span>
      </>
    ),
  },
  ACCURACY,
  PING,
];
/** With flags a score is more than frags, and what a player did for the team counts. */
const FLAGS: readonly Column[] = [
  { name: "Score", cell: ({ score }) => score },
  count("Captures", "capture"),
  count("Defended", "defence"),
  count("Assists", "assist"),
  PING,
];

/** The board's plate, with the mode or who won, and how the match stands. */
function Board({ wide = false, children, ...part }: Part & { wide?: boolean; children: ReactNode }) {
  const over = useArena(part, (s) => s.phase === "over");
  const title = useArena(part, (s) => TITLES[modeOf(s.rules)]);
  const result = useArena(part, winnerIn);
  const facts = useArena(part, (s) =>
    [
      s.rules?.map,
      !over && isElimination(s.rules) && `round ${roundNumber(s)}`,
      !over && s.clock !== null && (isElimination(s.rules) || !!s.rules?.minutes) && `${clockText(s.clock)} left`,
      over ? "the next map follows" : goalOf(s) > 0 && `first to ${goalOf(s)}`,
    ]
      .filter(Boolean)
      .join(", "),
  );
  const watching = useArena(part, (s) =>
    s.rows.flatMap(({ client }) => (s.players.get(client)?.spectator ? [s.players.get(client)!.name] : [])).join(", "),
  );
  const duel = useArena(part, (s) => modeOf(s.rules) === "oaduel");
  return (
    <section className={css.board} data-wide={wide || undefined} aria-label="Scoreboard">
      <header>
        <h2>{over ? result : title}</h2>
        <p>{facts}</p>
      </header>
      {children}
      {/* In a Tournament they are next in line, which its board says. */}
      {!duel && watching && <p className={css.watching}>Watching: {watching}</p>}
    </section>
  );
}
function winnerIn(state: ArenaState): string {
  if (isTeamGame(state.rules)) {
    const side = winnerOf(state);
    return side ? `${SIDE_NAMES[side]} wins` : "A tie";
  }
  const [first, second] = best(state.rows.filter(({ client }) => state.players.get(client)?.spectator === false));
  if (!first || first.score === second?.score) return "A tie";
  return first.client === state.self ? "You win" : `${state.players.get(first.client)!.name} wins`;
}

function useBots(part: Part): ReadonlySet<number> {
  const said = useArena(part, (s) => [...s.players.keys()].filter((client) => isBot(s, client)).join(" "));
  return new Set(said ? said.split(" ").map(Number) : []);
}

/** Kept up with every kill since the server's last list, so the order is worked out here. */
const best = (rows: readonly Row[]): Row[] => rows.toSorted((a, b) => b.score - a.score);

type TableProps = Part & {
  rows: readonly Row[];
  columns: readonly Column[];
  /** Counts the players from 1. */
  places?: boolean;
};
function Table({ rows, columns, places = false, link }: TableProps) {
  const players = useArena({ link }, (s) => s.players);
  const self = useArena({ link }, (s) => s.self);
  const out = useArena({ link }, (s) => s.round?.out);
  const bots = useBots({ link });
  return (
    <table>
      <thead>
        <tr>
          {places && <th scope="col">#</th>}
          <th scope="col">Player</th>
          {columns.map(({ name }) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.client} data-me={row.client === self || undefined} data-out={out?.has(row.client) || undefined}>
            {places && <td>{rows.findIndex(({ score }) => score === row.score) + 1}</td>}
            <th scope="row">
              <span>
                <Face link={link} head={players.get(row.client)?.head} />
                <span className={css.name}>{players.get(row.client)?.name}</span>
              </span>
            </th>
            {columns.map(({ name, cell }) => (
              <td key={name}>{cell(row, bots.has(row.client))}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function RaceBoard(part: Part) {
  const rows = useArena(part, (s) => s.rows);
  const players = useArena(part, (s) => s.players);
  return (
    <Board {...part}>
      <Table
        {...part}
        rows={best(rows.filter(({ client }) => players.get(client)?.spectator === false))}
        columns={ALONE}
        places
      />
    </Board>
  );
}

export function TeamsBoard(part: Part) {
  const own = useArena(part, ownSide);
  const flags = useArena(part, (s) => isFlagGame(s.rules));
  const left = own ?? "red";
  const columns = flags ? FLAGS : TEAMS;
  return (
    <Board {...part} wide>
      <div className={css.teams}>
        <Team {...part} side={left} own={own === left} columns={columns} />
        <Team {...part} side={otherSide(left)} own={false} columns={columns} />
      </div>
    </Board>
  );
}

function Team({ side, own, columns, link }: Part & { side: Side; own: boolean; columns: readonly Column[] }) {
  const score = useArena({ link }, (s) => scoreOf(s, side));
  const goal = useArena({ link }, goalOf);
  const rows = useArena({ link }, (s) => s.rows);
  const players = useArena({ link }, (s) => s.players);
  const team = best(rows.filter(({ client }) => players.get(client)?.side === side));
  return (
    <section aria-label={`${SIDE_NAMES[side]}: ${score}`}>
      <h3 data-side={side}>
        <Dial size={64} share={goal > 0 ? score / goal : 1} tone={side}>
          <b>{score}</b>
        </Dial>
        {SIDE_NAMES[side]}
        {own && ", your team"}
      </h3>
      <Table link={link} rows={team} columns={columns} />
    </section>
  );
}

/** The clock at full size with the weapon of every frag, both players beside it, and who plays next. */
export function DuelBoard(part: Part) {
  const { left, right } = useDuel(part);
  const players = useArena(part, (s) => s.players);
  const rows = useArena(part, (s) => s.rows);
  const clock = useArena(part, (s) => s.clock);
  const over = useArena(part, (s) => s.phase === "over");
  const queue = useArena(part, (s) => queueOf(s).join(" "));
  const bots = useBots(part);
  const one = (side: typeof left, tone: "gold" | "red") => {
    const player = side ? players.get(side.client) : undefined;
    const row = rows.find(({ client }) => client === side?.client);
    if (!side || !player) return <div className={css.one}>Nobody yet</div>;
    return (
      <div className={css.one}>
        <Dial size={104} share={1} tone={tone}>
          <DialFace link={part.link} head={player.head} />
        </Dial>
        <b>{player.name}</b>
        <dl>
          <dt>Accuracy</dt>
          <dd>{row ? `${row.accuracy}%` : "–"}</dd>
          <dt>Medals</dt>
          <dd>{row ? medalsOf(row) : "–"}</dd>
          <dt>Wins, losses</dt>
          <dd>
            {player.wins}, {player.losses}
          </dd>
          <dt>Ping</dt>
          <dd>{row ? PING.cell(row, bots.has(row.client)) : "–"}</dd>
        </dl>
      </div>
    );
  };
  return (
    <Board {...part}>
      <div className={css.duel}>
        {one(left, "gold")}
        <MatchDial link={part.link} size={300} left={left?.client ?? null} sudden={false} whole>
          <p className={css.sum}>
            {left?.score ?? 0} : {right?.score ?? 0}
            <small>{over || clock === null ? "match over" : `${clockText(clock)} left`}</small>
          </p>
        </MatchDial>
        {one(right, "red")}
      </div>
      {queue && (
        <footer>
          Next in line
          {queue.split(" ").map((client) => (
            <span key={client}>
              <Face link={part.link} head={players.get(Number(client))?.head} />
              {players.get(Number(client))?.name}
            </span>
          ))}
        </footer>
      )}
    </Board>
  );
}
