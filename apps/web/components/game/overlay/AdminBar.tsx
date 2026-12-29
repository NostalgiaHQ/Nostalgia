"use client";

// The admin command bar over a game whose match the shared overlay's store keeps: Counter-Strike and Half-Life.
import type { PlayerSource } from "@/lib/game/engine/players";
import type { MatchStore } from "@/lib/game/match/store";
import { useMatch } from "@/lib/game/match/useMatch";
import { type BarGame, barView, type BarView } from "@/lib/shared/adminBar";
import { CommandBar } from "./CommandBar";

/** What the bar shows now: the plugin's lists, with names from the client and teams and kills from the scoreboard. */
export function useBarView(store: MatchStore, players: PlayerSource | undefined, game?: BarGame): BarView {
  const admin = useMatch(store, (s) => s.admin);
  const scores = useMatch(store, (s) => s.players);
  return barView(admin, players?.read() ?? [], scores, game);
}

type Props = Omit<Parameters<typeof CommandBar>[0], "view"> & {
  store: MatchStore;
  players: PlayerSource | undefined;
  /** What the bar offers on this game; Counter-Strike's by default. */
  game?: BarGame;
};

export function AdminBar({ store, players, game, ...rest }: Props) {
  return <CommandBar view={useBarView(store, players, game)} {...rest} />;
}
