// The scoreboard: while Tab is held, and after a match with who won it. It keeps the server's last list, kept up with
// every kill since.
import { useStore } from "@/lib/shared/useStore";
import type { HudLink } from "@/lib/quake3/hud/link";
import type { Medal } from "@/lib/quake3/hud/names";
import css from "./Arena.module.scss";
import { Face } from "./Face";
import { MedalIcon } from "./icons";

const MEDALS: readonly Medal[] = ["excellent", "impressive", "humiliation"];

export function ArenaBoard({ link }: { link: HudLink }) {
  const rows = useStore(link.store, (s) => s.rows);
  const players = useStore(link.store, (s) => s.players);
  const self = useStore(link.store, (s) => s.self);
  const rules = useStore(link.store, (s) => s.rules);
  const over = useStore(link.store, (s) => s.phase === "over");
  const known = rows.filter((row) => players.has(row.client));
  const playing = known.filter((row) => !players.get(row.client)!.spectator).toSorted((a, b) => b.score - a.score);
  const watching = known.filter((row) => players.get(row.client)!.spectator);
  const [best, next] = playing;
  const tie = best !== undefined && next?.score === best.score;
  const won = best && (best.client === self ? "You win" : `${players.get(best.client)!.name} wins`);
  return (
    <section className={css.board} aria-label="Scoreboard">
      <header>
        <h2>{over && best ? (tie ? "A tie" : won) : rules?.server}</h2>
        <p>
          {rules?.map}
          {!!rules?.frags && ` · first to ${rules.frags}`}
        </p>
      </header>
      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Player</th>
            <th scope="col">Frags</th>
            <th scope="col">Medals</th>
            <th scope="col">Accuracy</th>
            <th scope="col">Minutes</th>
            <th scope="col">Ping</th>
          </tr>
        </thead>
        <tbody>
          {playing.map((row) => (
            <tr key={row.client} data-me={row.client === self || undefined}>
              <td>{playing.findIndex((other) => other.score === row.score) + 1}</td>
              <th scope="row">
                <Face link={link} head={players.get(row.client)!.head} />
                <span className={css.name}>{players.get(row.client)!.name}</span>
              </th>
              <td className={css.frags}>{row.score}</td>
              <td className={css.medals}>
                {MEDALS.filter((medal) => row.medals[medal] > 0).map((medal) => (
                  <span key={medal}>
                    <MedalIcon medal={medal} />
                    {row.medals[medal]}
                  </span>
                ))}
              </td>
              <td>{row.accuracy}%</td>
              <td>{row.minutes}</td>
              <td>{row.ping < 0 ? "Joining" : row.ping}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {watching.length > 0 && <p>Watching: {watching.map((row) => players.get(row.client)!.name).join(", ")}</p>}
    </section>
  );
}
