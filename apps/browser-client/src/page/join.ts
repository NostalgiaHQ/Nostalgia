// A server of a game Xash3D runs, for the site's page: from the site's list, then as its host says it is now.
import {
  ALL_GAMES_QUERY,
  type GoldSrcMode,
  type ListedGameServer,
  readGameServers,
  REGISTRY_PATH,
} from "@nostalgia/protocol";
import { type DirectGame, isDirect } from "@nostalgia/protocol/joins";
import type { GameServerInfo } from "@/components/game/GameScreen";
import type { SlotCount } from "../../../web/lib/game/slotWait";
import { PlayServer } from "../contract";
import { findPlace, type Get } from "../place";

export type JoinPlace = {
  address: string;
  port: number;
  country: string | null;
  mode: GoldSrcMode;
  base: string;
  fingerprints: string[];
};

/** A server this page plays. The other games have a page of their own each. */
type Entry = Exclude<ListedGameServer, { game: DirectGame }>;

export async function joinPlace(search: string, get: Get, local = false): Promise<JoinPlace | undefined> {
  const list = async () => {
    const response = await get(REGISTRY_PATH + ALL_GAMES_QUERY, { cache: "no-store", redirect: "error" });
    if (!response.ok) return [];
    const { servers } = readGameServers(await response.json());
    return servers.filter((server): server is Entry => !isDirect(server.game));
  };
  const place = await findPlace(search, list, local);
  if (!place) return undefined;
  const { entry, ...rest } = place;
  return { ...rest, country: entry.country, mode: entry.mode };
}

export type ServerLoad =
  | { kind: "ready"; server: GameServerInfo; locked: boolean }
  | { kind: "offline"; message: string };

const UNREACHABLE = "The game server didn't answer. Try again in a minute.";

/** The server to join, from its host, or why there is none. */
export async function loadServer(get: Get, place: JoinPlace, signal?: AbortSignal): Promise<ServerLoad> {
  let res: Response;
  try {
    res = await get(`${place.base}server.json`, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      ...(signal ? { signal } : {}),
    });
  } catch {
    return { kind: "offline", message: UNREACHABLE };
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return { kind: "offline", message: `Web play couldn't load the server (${res.status}).` };
  const parsed = PlayServer.safeParse(body);
  if (!parsed.success || parsed.data.port !== place.port)
    return { kind: "offline", message: "The game server sent an unexpected reply." };
  const { name, map, players, slots, amxx, mode, locked } = parsed.data;
  return {
    kind: "ready",
    locked,
    server: { id: place.address, name, map, players, slots, region: place.country, amxx, mode: mode ?? place.mode },
  };
}

/** The server's players and map now, for waiting out a full server; null when web play can't say. */
export async function countPlayers(get: Get, place: JoinPlace, signal: AbortSignal): Promise<SlotCount | null> {
  const load = await loadServer(get, place, signal);
  if (load.kind === "offline") return null;
  const { players, slots, map } = load.server;
  return { players, slots, map };
}

/** Where the site's Downloads page is, for the Esc menu's word about the desktop app. */
export const DOWNLOADS = "/downloads/";
