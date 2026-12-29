// The player of the HUD's preview as an admin of its server, so ~ opens the command bar over it.
import type { ListedMap } from "@nostalgia/protocol/admins";
import type { HudState } from "./match";

const MAPS: readonly ListedMap[] = [
  { name: "q3dm1", minutes: 48 },
  { name: "q3dm7", minutes: 0 },
  { name: "q3dm17", minutes: 21 },
  { name: "q3tourney2", minutes: null },
];

export function withAdminPreview(state: HudState): HudState {
  const players = Object.fromEntries(
    Array.from(state.players.keys(), (client) => [
      client + 1,
      { userid: client + 1, role: client === state.self ? ("owner" as const) : ("none" as const), bot: client > 2 },
    ]),
  );
  const lists = { bots: true, map: "q3dm7", players, maps: MAPS };
  return { ...state, admin: { role: "owner", lists, draft: null } };
}
