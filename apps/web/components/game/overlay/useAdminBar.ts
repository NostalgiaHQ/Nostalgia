"use client";

// The admin command bar over a game whose match the shared overlay's store keeps: Counter-Strike and Half-Life.
import { type BarGame, barView } from "@/lib/shared/adminBar";
import type { MatchLink } from "@/lib/game/match/attach";
import { useMatch } from "@/lib/game/match/useMatch";
import { type BarCalls, useCommandBar } from "./useCommandBar";

type Options = BarCalls & {
  link: Pick<MatchLink, "store" | "players" | "command">;
  /** What the bar offers on this game; Counter-Strike's by default. */
  game?: BarGame;
};

export function useAdminBar({ link, game, ...rest }: Options) {
  const { store, players, command } = link;
  const role = useMatch(store, (s) => s.admin?.role ?? "none");
  const view = () => {
    const s = store.get();
    return barView(s.admin, players?.read() ?? [], s.players, game);
  };
  return useCommandBar({ role, view, command, ...rest });
}
