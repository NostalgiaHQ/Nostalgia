// The scoreboard of a match between two teams: the player's own on the left, each team's best first. After the match it
// says who won.
import type { ReactNode } from "react";
import { isFlagGame } from "@/lib/quake3/hud/flags";
import type { Medal } from "@/lib/quake3/hud/names";
import { otherSide, type Row, type Side, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { goalOf, ownSide, scoreOf, winnerOf } from "@/lib/quake3/hud/team";
import { Face } from "./Face";
import { MEDAL_NAMES, MedalIcon } from "./icons";
import { clockText, type Part, useHud } from "./read";
import css from "./Team.module.scss";

const MEDALS: readonly Medal[] = ["excellent", "impressive", "humiliation"];

type Column = { name: string; cell: (row: Row) => ReactNode };
const PING: Column = { name: "Ping", cell: ({ ping }) => (ping < 0 ? "Joining" : ping) };
const count = (name: string, medal: Medal): Column => ({ name, cell: ({ medals }) => medals[medal] || "–" });
const FRAGS: readonly Column[] = [
  { name: "Frags", cell: ({ score }) => score },
  {
    name: "Medals",
    cell: ({ medals }) =>
      MEDALS.filter((medal) => medals[medal] > 0).map((medal) => (
        <span key={medal} className={css.medal} title={MEDAL_NAMES[medal]}>
          <MedalIcon medal={medal} />
          {medals[medal]}
        </span>
      )),
  },
  { name: "Accuracy", cell: ({ accuracy }) => `${accuracy}%` },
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

export function TeamBoard(part: Part) {
  const rules = useHud(part, (s) => s.rules);
  const over = useHud(part, (s) => s.phase === "over");
  const winner = useHud(part, winnerOf);
  const clock = useHud(part, (s) => s.clock);
  const own = useHud(part, ownSide);
  const rows = useHud(part, (s) => s.rows);
  const players = useHud(part, (s) => s.players);
  const watching = rows.flatMap(({ client }) => {
    const player = players.get(client);
    return player?.spectator ? [player.name] : [];
  });
  const goal = useHud(part, goalOf);
  const flags = isFlagGame(rules);
  const columns = flags ? FLAGS : FRAGS;
  const left = own ?? "red";
  const facts = [
    rules?.map,
    !over && clock !== null && !!rules?.minutes && `${clockText(clock)} left`,
    goal > 0 && `first to ${goal}`,
  ];
  return (
    <section className={css.board} data-flags={flags || undefined} aria-label="Scoreboard">
      <header>
        <h2>{over ? (winner ? `${SIDE_NAMES[winner]} wins` : "A tie") : rules?.server}</h2>
        <p>{facts.filter(Boolean).join(" · ")}</p>
      </header>
      <div>
        <Side link={part.link} side={left} own={own === left} columns={columns} />
        <Side link={part.link} side={otherSide(left)} own={false} columns={columns} />
      </div>
      {watching.length > 0 && <p>Watching: {watching.join(", ")}</p>}
    </section>
  );
}

type SideProps = { side: Side; own: boolean; columns: readonly Column[] };
function Side({ side, own, columns, ...part }: Part & SideProps) {
  const score = useHud(part, (s) => scoreOf(s, side));
  const players = useHud(part, (s) => s.players);
  const self = useHud(part, (s) => s.self);
  const rows = useHud(part, (s) => s.rows);
  const team = rows.filter(({ client }) => players.get(client)?.side === side).toSorted((a, b) => b.score - a.score);
  return (
    <table data-team={side}>
      <caption>
        <span>
          {SIDE_NAMES[side]}
          {own && ", your team"}
        </span>
        <b>{score}</b>
      </caption>
      <thead>
        <tr>
          <th scope="col">Player</th>
          {columns.map(({ name }) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {team.map((row) => (
          <tr key={row.client} data-me={row.client === self || undefined}>
            <th scope="row">
              <span>
                <Face link={part.link} head={players.get(row.client)!.head} />
                <span className={css.name}>{players.get(row.client)!.name}</span>
              </span>
            </th>
            {columns.map(({ name, cell }) => (
              <td key={name}>{cell(row)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
