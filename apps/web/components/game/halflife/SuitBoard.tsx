"use client";

// The clock at the top of the suit's HUD (our place, or both teams' scores, around the time left) and the scoreboard,
// which shows while Tab is held and once the match is over. Names and pings come from the game's player list, read
// again each second.
import { useEffect, useState } from "react";
import type { PlayerInfo, PlayerSource } from "@/lib/game/engine/players";
import { roundSeconds } from "@/lib/game/halflife/round";
import {
  board,
  type BoardTeam,
  clockText,
  matchLine,
  ordinal,
  scoreWord,
  standing,
} from "@/lib/game/halflife/standing";
import type { Suit } from "@/lib/game/halflife/state";
import { pingText, type Row } from "@/lib/game/match/scoreboard";
import type { MatchStore, Store } from "@/lib/game/match/store";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import { PlayerName, ScoreboardFooter } from "../overlay/ScoreboardPlayers";
import { VoteKick } from "../overlay/VoteKick";
import { useNow } from "./SuitRound";
import css from "./Suit.module.scss";

type Props = { store: MatchStore; suit: Store<Suit>; players: PlayerSource | undefined };

function useBoard({ store, suit, players }: Props, flags = false) {
  const [info, setInfo] = useState<readonly PlayerInfo[]>(() => players?.read({ flags }) ?? []);
  useEffect(() => {
    const read = () => setInfo(players?.read({ flags }) ?? []);
    read();
    const timer = setInterval(read, 1000);
    return () => clearInterval(timer);
  }, [players, flags]);
  const state = useMatch(store, (s) => s);
  const own = useStore(suit, (s) => s);
  return { board: board(info, state, own), numbers: own.numbers, round: own.round, flags: own.flags };
}

const sideClass = ({ side }: Pick<BoardTeam, "side">) => (side === "T" ? css.t1 : side === "CT" ? css.t2 : undefined);

export function SuitClock(props: Props) {
  const { board: now, numbers, round, flags } = useBoard(props);
  const { secondsLeft, fragLimit, teamplay } = numbers;
  const mine = standing(now);
  const [first, second] = now.teams;
  const at = useNow(round !== null);
  // In a round, its own time: the match's stays on the scoreboard.
  const seconds = round ? roundSeconds(round, at) : secondsLeft;
  const time =
    seconds === null ? null : <span data-warn={round?.phase === "leak" || undefined}>{clockText(seconds)}</span>;
  if (teamplay && first && second)
    return (
      <div className={css.clock}>
        <span className={css.t1} title={first.name}>
          {first.frags}
        </span>
        {time ?? <span className={css.dash}>–</span>}
        <span className={css.t2} title={second.name}>
          {second.frags}
        </span>
      </div>
    );
  if (!mine && !time) return null;
  return (
    <div className={css.clock}>
      {mine && <span>{ordinal(mine.place)}</span>}
      {time}
      {mine && (
        <span>
          {mine.frags} <small>{fragLimit > 0 ? `/ ${fragLimit}` : scoreWord({ round, flags }, mine.frags)}</small>
        </span>
      )}
    </div>
  );
}

function PlayerRow({ row, place }: { row: Row; place: number }) {
  return (
    <tr data-me={row.me || undefined} data-dead={row.dead || undefined}>
      <td>{place}</td>
      <td>
        <PlayerName row={row} />
      </td>
      <td>{row.frags}</td>
      <td>{row.deaths}</td>
      <td>{pingText(row)}</td>
    </tr>
  );
}

type BoardProps = Props & { serverName: string; map: string; command: (text: string) => void };

export function SuitBoard({ serverName, map, command, ...props }: BoardProps) {
  const { board: now, numbers, round, flags } = useBoard(props, true);
  return (
    <section className={css.board} aria-label="Scoreboard">
      <h3>
        <span>
          <i aria-hidden="true">λ</i>
          {serverName}
        </span>
        <small>{matchLine(map, numbers)}</small>
      </h3>
      <div className={css.boardRows}>
        <table>
          <thead>
            <tr>
              <th aria-label="Place" />
              <th>Player</th>
              <th>{round ? "Wins" : flags ? "Points" : "Frags"}</th>
              <th>Deaths</th>
              <th>Ping</th>
            </tr>
          </thead>
          {now.teams.map((team) => (
            <tbody key={team.key} aria-label={team.name || undefined}>
              {team.name && (
                <tr className={`${css.team} ${sideClass(team) ?? ""}`}>
                  <td />
                  <th scope="rowgroup">{team.name}</th>
                  <td>{team.frags}</td>
                  <td />
                  <td />
                </tr>
              )}
              {team.rows.map((row, i) => (
                <PlayerRow key={row.index} row={row} place={i + 1} />
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <ScoreboardFooter spectators={now.spectators} />
      <div className={css.boardVote}>
        <VoteKick store={props.store} command={command} voters="server" />
      </div>
    </section>
  );
}
