// Tournament's scoreboard: the two of them side by side, the whole match line with every frag's weapon, and who is next.
import type { ReactNode } from "react";
import { queueOf } from "@/lib/quake3/hud/duel";
import type { Medal } from "@/lib/quake3/hud/match";
import type { Row } from "@/lib/quake3/hud/servertext";
import css from "./Duel.module.scss";
import { MatchLine } from "./DuelHud";
import { Face } from "./Face";
import { MedalIcon } from "./icons";
import { type Part, useDuel, useHud } from "./read";

const MEDALS: readonly Medal[] = ["excellent", "impressive", "humiliation"];

function Medals({ row }: { row: Row }) {
  const won = MEDALS.filter((medal) => row.medals[medal] > 0);
  if (won.length === 0) return "–";
  return won.map((medal) => (
    <span key={medal} className={css.medal}>
      <MedalIcon medal={medal} />
      {row.medals[medal]}
    </span>
  ));
}

export function DuelBoard(part: Part) {
  const { left, right } = useDuel(part);
  const players = useHud(part, (s) => s.players);
  const rows = useHud(part, (s) => s.rows);
  const rules = useHud(part, (s) => s.rules);
  const self = useHud(part, (s) => s.self);
  const over = useHud(part, (s) => s.phase === "over");
  const queue = useHud(part, (s) => queueOf(s).join(" "));
  const waits = queue ? queue.split(" ").map(Number) : [];
  const of = (client: number | undefined) => ({
    player: client === undefined ? undefined : players.get(client),
    row: rows.find((row) => row.client === client),
  });
  const [a, b] = [of(left?.client), of(right?.client)];
  const lead = (left?.score ?? 0) - (right?.score ?? 0);
  const winner = lead > 0 ? left : lead < 0 ? right : null;
  const result = !winner ? "A tie" : winner.client === self ? "You win" : `${players.get(winner.client)?.name} wins`;
  const line = (label: string, show: (one: typeof a) => ReactNode) => (
    <tr>
      <td>{show(a)}</td>
      <th scope="row">{label}</th>
      <td>{show(b)}</td>
    </tr>
  );
  return (
    <section className={css.board} aria-label="Scoreboard">
      <header>
        <h2>{over && right ? result : rules?.server}</h2>
        <p>
          {rules?.map}
          {!!rules?.frags && `, first to ${rules.frags}`}
        </p>
      </header>
      <div className={css.faces}>
        <p>
          <Face link={part.link} head={a.player?.head} />
          <span>{a.player?.name}</span>
        </p>
        <b>
          {left?.score ?? 0}
          <i>:</i>
          {right?.score ?? 0}
        </b>
        <p>
          <span>{b.player?.name ?? "No opponent"}</span>
          <Face link={part.link} head={b.player?.head} />
        </p>
      </div>
      <table>
        <tbody>
          {line("Accuracy", ({ row }) => (row ? `${row.accuracy}%` : "–"))}
          {line("Medals", ({ row }) => (row ? <Medals row={row} /> : "–"))}
          {line("Wins and losses", ({ player }) => (player ? `${player.wins} – ${player.losses}` : "–"))}
          {line("Ping", ({ row }) => (!row ? "–" : row.ping < 0 ? "Joining" : `${row.ping} ms`))}
        </tbody>
      </table>
      <div className={css.story}>
        <MatchLine link={part.link} whole />
      </div>
      <footer>
        {waits.length === 0 ? (
          <span>{over ? "The next match is between the same two" : "Nobody else is waiting to play"}</span>
        ) : (
          <>
            <span>{over && winner?.client === self ? "You stay. Next up" : over ? "Next up" : "Next in line"}</span>
            {(over ? waits.slice(0, 1) : waits.slice(0, 5)).map((client) => (
              <p key={client}>
                <Face link={part.link} head={players.get(client)?.head} />
                {players.get(client)?.name}
              </p>
            ))}
            {!over && waits.length > 5 && <span>and {waits.length - 5} more</span>}
          </>
        )}
      </footer>
    </section>
  );
}
