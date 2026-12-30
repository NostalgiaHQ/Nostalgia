// The server's admins as the page sees them in Quake III Arena: the player's role and the lists for their command bar,
// from the lines Nostalgia Server sends through the game (apps/server/src/games/quake3/admins.ts), and what the bar shows
// of the match. Pure, so it is unit tested.
import { type ListDraft, readListLine, roleIn } from "@nostalgia/protocol/admins";
import type { Admin } from "../../game/match/admin";
import { type BarGame, type BarPlayer, type BarView, COUNTER_STRIKE_BAR } from "../../shared/adminBar";
import type { HudState } from "./match";
import { GAME, isTeamGame, type Rules } from "./servertext";

/** `draft` is a list that is still coming. */
export type AdminSeen = Admin & { draft: ListDraft | null };
export const NO_ADMIN: AdminSeen = { role: "none", lists: null, draft: null };

export function withAdminLine(admin: AdminSeen, line: string): AdminSeen {
  const role = roleIn(line);
  if (role !== null) return role === "none" ? NO_ADMIN : { ...admin, role };
  const read = readListLine(admin.draft, line);
  if (!read) return admin;
  const { draft, done } = read;
  return done ? { role: done.role, lists: done, draft } : { ...admin, draft };
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** What the bar offers: no rounds and no slaps, and the game's own vote, a yes or no to one map. */
function barGame(rules: Rules | null): BarGame {
  const points = rules?.type === GAME.flags;
  return {
    ...COUNTER_STRIKE_BAR,
    rounds: false,
    slaps: false,
    votes: "map",
    restart: { label: "Restart the match", detail: "Scores and the clock start over" },
    score: points ? ["point", "points"] : ["frag", "frags"],
    teams: isTeamGame(rules)
      ? [
          { id: "red", side: "T", name: "the red team", key: "R" },
          { id: "blue", side: "CT", name: "the blue team", key: "U" },
        ]
      : // In a duel the game itself brings in who is next.
        rules?.type === GAME.duel
        ? []
        : [{ id: "FREE", side: "T", name: "the match", key: "M" }],
    roles: {
      moderator: "Slays, moves, kicks and bans for up to a day; starts map votes",
      admin: "All that, bans for longer, changes the map, restarts the match, runs the bots and makes moderators",
    },
  };
}

export type BarState = Pick<HudState, "admin" | "players" | "rows" | "rules" | "self">;

export function quakeBar({ admin, players, rows, rules, self }: BarState): BarView {
  const { role, lists } = admin;
  const teams = isTeamGame(rules);
  const others = [...players].filter(([client]) => client !== self);
  return {
    role,
    loaded: lists !== null,
    bots: lists?.bots ?? false,
    map: lists?.map ?? "",
    players: others
      .map(([client, player]): BarPlayer => {
        // The lists count players from 1.
        const listed = lists?.players[client + 1];
        return {
          index: client,
          name: player.name,
          // Without teams everyone who plays is on one, which has no name.
          team: player.spectator ? "SPECTATOR" : teams && player.side === "blue" ? "CT" : "T",
          squad: player.spectator ? undefined : !teams ? "" : player.side === "blue" ? "Blue" : "Red",
          frags: rows.find((row) => row.client === client)?.score ?? 0,
          dead: false,
          userid: listed?.userid ?? null,
          role: listed?.role ?? "none",
          bot: listed?.bot ?? false,
        };
      })
      .sort(byName),
    maps: [...(lists?.maps ?? [])].sort(byName),
    game: barGame(rules),
  };
}
