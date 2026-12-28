"use client";

import type { PlayerSource } from "@/lib/game/engine/players";
import { formatStatus } from "@/lib/game/match/statusBar";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { teamClass } from "./teams";
import css from "./Overlay.module.scss";

/** The server's status line: CS's target ID, or a plugin's text such as War3FT's race and XP. */
export function StatusLine({ store, players }: { store: MatchStore; players: PlayerSource | undefined }) {
  const status = useMatch(store, (s) => s.status);
  const roster = useMatch(store, (s) => s.players);
  let info: ReturnType<PlayerSource["read"]> | undefined;
  const nameOf = (index: number) => (info ??= players?.read() ?? []).find((p) => p.index === index)?.name;
  const lines = Object.keys(status.lines)
    .map(Number)
    .sort((a, b) => a - b)
    .map((n) => formatStatus(status.lines[n] ?? "", status.values, nameOf))
    .filter((segments) => segments.length > 0);
  if (lines.length === 0) return null;
  return (
    <div className={css.status}>
      {lines.map((segments, n) => (
        <p key={n}>
          {segments.map((s, i) => (
            <span key={i} className={s.player === undefined ? undefined : teamClass(roster[s.player]?.team)}>
              {s.text}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
