// The player of the HUD's preview as an admin of its server, so ~ opens the command bar over it.
import type { ListedMap } from "@nostalgia/protocol/admins";
import { type Match, selfOf } from "../match";

const MAPS: readonly ListedMap[] = [
  { name: "oasis", minutes: 0 },
  { name: "battery", minutes: 48 },
  { name: "goldrush", minutes: 21 },
  { name: "radar", minutes: 75 },
  { name: "railgun", minutes: 1500 },
  { name: "fueldump", minutes: null },
];

export function withAdminPreview(state: Match): Match {
  const players = Object.fromEntries(
    Array.from(state.players.values(), ({ client, bot }) => [
      client + 1,
      { userid: client + 1, role: client === selfOf(state) ? ("owner" as const) : ("none" as const), bot },
    ]),
  );
  return {
    ...state,
    admin: { role: "owner", lists: { bots: true, map: "oasis", players, maps: MAPS }, draft: null },
  };
}
