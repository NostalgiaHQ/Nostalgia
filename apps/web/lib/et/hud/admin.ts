// What the admins' command bar shows of a match in Enemy Territory. Pure, so it is unit tested.
import { type BarGame, type BarPlayer, type BarView, byName, COUNTER_STRIKE_BAR } from "../../shared/adminBar";
import { openQuestion, openVote } from "./asks";
import { SIDE_NAMES } from "./classes";
import { type Match, selfOf, sideOfPlayer } from "./match";

/** What the bar offers: no rounds and no slaps, and the game's own vote, a yes or no to one map. */
const GAME: BarGame = {
  ...COUNTER_STRIKE_BAR,
  rounds: false,
  slaps: false,
  votes: "map",
  restart: { label: "Restart the match", detail: "The map, its clock and everyone’s XP start over" },
  score: ["XP", "XP"],
  // The server's names for them (apps/server/src/games/et/modes.ts).
  teams: [
    { id: "Axis", side: "T", name: "the Axis", key: "X" },
    { id: "Allies", side: "CT", name: "the Allies", key: "L" },
  ],
  roles: {
    moderator: "Slays, moves, kicks and bans for up to a day; starts map votes",
    admin: "All that, bans for longer, changes the map, restarts the match, runs the bots and makes moderators",
  },
};

export function etBar(state: Match): BarView {
  const { role, lists } = state.admin;
  const xp = new Map(state.scores?.list.map((score) => [score.client, score.xp]));
  return {
    role,
    loaded: lists !== null,
    bots: lists?.bots ?? false,
    map: lists?.map ?? "",
    players: [...state.players.values()]
      .filter(({ client }) => client !== selfOf(state))
      .map(({ client, name, bot }): BarPlayer => {
        const side = sideOfPlayer(state, client);
        // The lists count players from 1.
        const listed = lists?.players[client + 1];
        return {
          index: client,
          name,
          team: side === null ? "SPECTATOR" : side === "axis" ? "T" : "CT",
          squad: side ? SIDE_NAMES[side] : undefined,
          frags: xp.get(client) ?? 0,
          dead: false,
          userid: listed?.userid ?? null,
          role: listed?.role ?? "none",
          bot: listed?.bot ?? bot,
        };
      })
      .sort(byName),
    maps: [...(lists?.maps ?? [])].sort(byName),
    game: GAME,
  };
}

/** F2 is the game's own "no" while it asks the player something. */
export const answers = (state: Match): boolean => openQuestion(state) !== null || openVote(state) !== null;
