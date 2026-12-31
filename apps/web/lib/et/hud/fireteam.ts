// The fireteam above the own numbers: a face in a round health bar for each mate.
import type { Sign } from "./art";
import { fireteamOf, type Match, playerOf, selfOf } from "./match";
import type { Mate } from "./marks";
import { squareOf } from "./map";
import { isOver, isWatcher } from "./numbers";
import { mostHealth, throughOther, weaponView } from "./pieces";
import type { FireteamView, MateView } from "./view";
import { callSign } from "./voice";

/** A mate with less health than this needs a medic. */
const LOW = 50;
/** How long the sign of a call stays over a mate. */
export const CALL_MS = 5000;

/** The sign of what somebody called last: the voice menu's own, or what the server tells of them. */
export function callsNow(state: Match, client: number, mate: Mate | undefined): Sign | null {
  const said = state.talk.findLast(
    ({ from, call, at }) => from === client && call !== null && state.time - at < CALL_MS,
  );
  if (said?.call) return callSign(said.call);
  return mate?.calls ? ({ medic: "medic", ammo: "ammo", voice: "voice" } as const)[mate.calls] : null;
}

/** Whose fireteam shows: of whom one watches, too. */
export function fireteamView(state: Match): FireteamView | null {
  const n = state.numbers;
  if (!n || isOver(n)) return null;
  const client = isWatcher(n) && throughOther(n) ? n.client : selfOf(state);
  const team = fireteamOf(state, client);
  if (!team) return null;
  const mates = team.clients
    .filter((one) => one !== client)
    // The leader first, then by their numbers, as the original lists them.
    .toSorted((a, b) => Number(b === team.leader) - Number(a === team.leader) || a - b)
    .map((one) => mateView(state, one, team.leader))
    .filter((mate) => mate !== null);
  return { name: team.name, closed: team.closed, mates };
}

function mateView(state: Match, client: number, leader: number): MateView | null {
  const player = playerOf(state, client);
  if (!player?.cls) return null;
  const mate = state.marks.mates.find((one) => one.client === client);
  const now = mate?.state ?? "up";
  const health = now === "wounded" ? 0 : now === "waits" ? null : (mate?.health ?? null);
  const weapon = mate?.weapon || player.weapon;
  return {
    client,
    name: player.name,
    cls: player.cls,
    next: player.nextCls === player.cls ? null : player.nextCls,
    state: now,
    health,
    share: health === null ? 0 : Math.min(1, health / mostHealth(state, client)),
    low: health !== null && health < LOW,
    weapon: weapon ? weaponView(weapon) : null,
    leads: client === leader,
    carries: mate?.carries ?? false,
    disguised: mate?.disguised ?? false,
    shielded: mate?.shielded ?? false,
    calls: callsNow(state, client, mate),
    picked: mate?.picked ?? false,
    stalls: mate?.stalls ?? false,
    square: mate?.placed && now !== "waits" ? squareOf(state.map?.bounds ?? null, mate) : null,
  };
}
