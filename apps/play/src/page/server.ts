// What the play page needs before it opens the game: the server it joins (server.json, from Nostalgia Server), the
// browser support for web play, and what the page kept in the browser before player profiles (profiles.ts makes the
// first profile from it). Kept free of the DOM so it is unit tested.
import { guestNick, ReportedMode } from "@nostalgia/protocol";
import * as z from "zod";
import type { GameServerInfo } from "@/components/game/GameScreen";
import { usablePicture } from "../../../web/lib/game/setup/profileStore";
import { type PlaySetup, readSetup } from "../../../web/lib/game/setup/setup";
import type { SlotCount } from "../../../web/lib/game/slotWait";
import { DEFAULT_SPRAY } from "../../../web/lib/game/setup/spray";

/** server.json: apps/server/src/web/play.ts PlayServer. */
const PlayServer = z.object({
  name: z.string(),
  map: z.string(),
  players: z.number().int().nonnegative(),
  slots: z.number().int().positive(),
  amxx: z.boolean(),
  mode: ReportedMode.optional(),
  /** Players need its password to join (lib/game/serverPassword). */
  locked: z.boolean().default(false),
});

export type ServerLoad =
  | { kind: "ready"; server: GameServerInfo; locked: boolean }
  | { kind: "offline"; message: string };

/** The one server this page joins, as GameScreen keys what it keeps per server (its admin secret). */
export const SERVER_ID = "server";

const OFFLINE = "The server isn't running. Start it on Nostalgia Server's page, then try again.";

/** The server to join, from server.json beside the page, or why there is none. */
export async function loadServer(get: (url: string) => Promise<Response>): Promise<ServerLoad> {
  let res: Response;
  try {
    res = await get("server.json");
  } catch {
    return { kind: "offline", message: "Nostalgia Server didn't answer. Check that its container is running." };
  }
  if (res.status === 503) return { kind: "offline", message: OFFLINE };
  const parsed = res.ok ? PlayServer.safeParse(await res.json().catch(() => null)) : undefined;
  if (!parsed?.success)
    return { kind: "offline", message: `Nostalgia Server couldn't say which server to join (${res.status}).` };
  // One Nostalgia Server runs one server, and the browser keeps the admin secret per origin anyway.
  const { locked, ...server } = parsed.data;
  return { kind: "ready", locked, server: { id: SERVER_ID, region: "Nostalgia Server", ...server } };
}

/**
 * The server's player count and map now, for waiting out a full server: Nostalgia Server refreshes server.json from the
 * game server every 2 s, so reading it asks the game server nothing. Null when it can't say (stopped, unreachable).
 */
export async function countPlayers(
  get: (url: string, init: RequestInit) => Promise<Response>,
  signal: AbortSignal,
): Promise<SlotCount | null> {
  const load = await loadServer((url) => get(url, { cache: "no-store", signal }));
  if (load.kind === "offline") return null;
  const { players, slots, map } = load.server;
  return { players, slots, map };
}

export const NAME_KEY = "nostalgia.play.name";

/** The player's name: the one this browser was given before, or a new guest name it keeps. */
export function playerName(storage: Storage | null, random: () => number = Math.random): string {
  const kept = storage?.getItem(NAME_KEY);
  if (kept) return kept;
  const name = guestNick(random);
  try {
    storage?.setItem(NAME_KEY, name);
  } catch {
    // A full or refused storage only means a new name next time.
  }
  return name;
}

export const SETUP_KEY = "nostalgia.play.setup";
export const PICTURE_KEY = "nostalgia.play.spray";

/** The one setup the page kept before player profiles (lib/game/setup), with the player's name. */
export function loadSetup(
  storage: Storage | null,
  random: () => number = Math.random,
): { setup: PlaySetup; picture: string | null } {
  const setup = readSetup(storage, SETUP_KEY, playerName(storage, random));
  let picture: string | null = null;
  try {
    picture = storage?.getItem(PICTURE_KEY) ?? null;
  } catch {
    // Refused storage: no picture kept.
  }
  const usable = usablePicture(picture);
  // A picture spray without its picture falls back to the default spray.
  const spray = setup.spray.kind === "picture" && !usable ? DEFAULT_SPRAY : setup.spray;
  return { setup: { ...setup, spray }, picture: usable ? picture : null };
}
