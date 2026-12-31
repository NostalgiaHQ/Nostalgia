"use client";

// The scoreboard, while Tab is held and once the map is over, and what a won round says. Names and pings come from the
// game's player list, read again each second.
import { useEffect, useState } from "react";
import type { FrontLink } from "@/lib/game/dod/attach";
import { frontBoard, type FrontTeam, SIDE_NAMES } from "@/lib/game/dod/board";
import { mapTitle } from "@/lib/game/dod/overview";
import { clockText, type RoundWon, type Top } from "@/lib/game/dod/state";
import type { PlayerInfo } from "@/lib/game/engine/players";
import { pingText } from "@/lib/game/match/scoreboard";
import { useMatch, useStore } from "@/lib/game/match/useMatch";
import { PlayerName, ScoreboardFooter } from "../overlay/ScoreboardPlayers";
import { VoteKick } from "../overlay/VoteKick";
import css from "./Front.module.scss";

function useBoard(link: FrontLink) {
  const { players } = link;
  const [info, setInfo] = useState<readonly PlayerInfo[]>(() => players?.read({ flags: true }) ?? []);
  useEffect(() => {
    const timer = setInterval(() => setInfo(players?.read({ flags: true }) ?? []), 1000);
    return () => clearInterval(timer);
  }, [players]);
  const state = useMatch(link.store, (s) => s);
  const front = useStore(link.front, (f) => f);
  return frontBoard(info, state, front);
}

function TeamTable({ team }: { team: FrontTeam }) {
  return (
    <table>
      <caption className={team.side === 1 ? css.allies : css.axis}>
        {team.name} <span>{team.score}</span>
      </caption>
      <thead>
        <tr>
          <th>Player</th>
          <th>Class</th>
          <th>Flags</th>
          <th>Kills</th>
          <th>Deaths</th>
          <th>Ping</th>
        </tr>
      </thead>
      <tbody>
        {team.rows.map((row) => (
          <tr key={row.index} data-me={row.me || undefined} data-dead={row.dead || undefined}>
            <td>
              <PlayerName row={row} />
            </td>
            <td>{row.soldier}</td>
            <td>{row.flags}</td>
            <td>{row.frags}</td>
            <td>{row.deaths}</td>
            <td>{pingText(row)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FrontBoard({ link, serverName, map }: { link: FrontLink; serverName: string; map: string }) {
  const board = useBoard(link);
  const left = useStore(link.front, (f) => f.numbers.secondsLeft);
  return (
    <section className={`${css.pane} ${css.board}`} aria-label="Scoreboard">
      <h2>
        {mapTitle(map)}
        <small>
          {serverName}
          {left !== null && ` · ${clockText(left)} left`}
        </small>
      </h2>
      <div className={css.boardTeams}>
        {board.teams.map((team) => (
          <TeamTable key={team.side} team={team} />
        ))}
      </div>
      <ScoreboardFooter spectators={board.spectators} />
      <VoteKick store={link.store} command={link.command} />
    </section>
  );
}

const WON_MS = 10_000;

export function FrontWon({ link, won, me }: { link: FrontLink; won: RoundWon; me: number | null }) {
  const teams = useMatch(link.store, (s) => s.teams);
  const [over, setOver] = useState(false);
  useEffect(() => {
    setOver(false);
    const timer = setTimeout(() => setOver(true), Math.max(0, won.at + WON_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [won]);
  if (over) return null;
  const roster = link.players?.read() ?? [];
  const said = (top: Top | null, one: string, more: string) => {
    const name = top && (top.player === me ? "You" : roster.find((p) => p.index === top.player)?.name);
    return top && name ? `${name} ${top.count} ${top.count === 1 ? one : more}` : null;
  };
  const best = [said(won.best.flags, "flag", "flags"), said(won.best.kills, "kill", "kills")].filter(Boolean);
  return (
    <div className={css.won} role="status">
      <h2 className={won.side === 1 ? css.allies : won.side === 2 ? css.axis : undefined}>
        {won.side ? `${SIDE_NAMES[won.side]} win` : "Nobody wins"}
      </h2>
      <span>
        {won.took !== null && `After ${clockText(won.took / 1000)}. `}
        Allies {teams.T}, Axis {teams.CT}.
      </span>
      {best.length > 0 && <b>{best.join(" · ")}</b>}
    </div>
  );
}
