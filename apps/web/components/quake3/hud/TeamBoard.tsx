// The scoreboard of a match between two teams: the player's own on the left, each team's best first. After the match it
// says who won.
import type { Medal } from "@/lib/quake3/hud/match";
import { otherSide, type Side, SIDE_NAMES } from "@/lib/quake3/hud/servertext";
import { ownSide, scoreOf, winnerOf } from "@/lib/quake3/hud/team";
import { Face } from "./Face";
import { MEDAL_NAMES, MedalIcon } from "./icons";
import { clockText, type Part, useHud } from "./read";
import css from "./Team.module.scss";

const MEDALS: readonly Medal[] = ["excellent", "impressive", "humiliation"];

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
  const left = own ?? "red";
  const facts = [
    rules?.map,
    !over && clock !== null && !!rules?.minutes && `${clockText(clock)} left`,
    !!rules?.frags && `first to ${rules.frags}`,
  ];
  return (
    <section className={css.board} aria-label="Scoreboard">
      <header>
        <h2>{over ? (winner ? `${SIDE_NAMES[winner]} wins` : "A tie") : rules?.server}</h2>
        <p>{facts.filter(Boolean).join(" · ")}</p>
      </header>
      <div>
        <Side link={part.link} side={left} own={own === left} />
        <Side link={part.link} side={otherSide(left)} own={false} />
      </div>
      {watching.length > 0 && <p>Watching: {watching.join(", ")}</p>}
    </section>
  );
}

function Side({ side, own, ...part }: Part & { side: Side; own: boolean }) {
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
          <th scope="col">Frags</th>
          <th scope="col">Medals</th>
          <th scope="col">Accuracy</th>
          <th scope="col">Ping</th>
        </tr>
      </thead>
      <tbody>
        {team.map(({ client, score: frags, medals, accuracy, ping }) => (
          <tr key={client} data-me={client === self || undefined}>
            <th scope="row">
              <span>
                <Face link={part.link} head={players.get(client)!.head} />
                <span className={css.name}>{players.get(client)!.name}</span>
              </span>
            </th>
            <td>{frags}</td>
            <td>
              {MEDALS.filter((medal) => medals[medal] > 0).map((medal) => (
                <span key={medal} className={css.medal} title={MEDAL_NAMES[medal]}>
                  <MedalIcon medal={medal} />
                  {medals[medal]}
                </span>
              ))}
            </td>
            <td>{accuracy}%</td>
            <td>{ping < 0 ? "Joining" : ping}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
