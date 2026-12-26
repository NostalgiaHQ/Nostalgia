// Quake III Arena's server for the site's page: from the site's list, then as its host says it is now.
import { ALL_GAMES_QUERY, GameServerList, type ListedGameServer, REGISTRY_PATH } from "@nostalgia/protocol";
import { loadServer, type ServerLoad } from "@/lib/quake3/server";
import { findPlace, type Get, type Place } from "../place";

export type Quake3Entry = Extract<ListedGameServer, { game: "quake3" }>;
export type Quake3Place = Place<Quake3Entry>;

/** The listed server the page's query names. */
export function quake3Place(search: string, get: Get, local = false): Promise<Quake3Place | undefined> {
  const list = async () => {
    const response = await get(REGISTRY_PATH + ALL_GAMES_QUERY, { cache: "no-store", redirect: "error" });
    if (!response.ok) return [];
    const { servers } = GameServerList.parse(await response.json());
    return servers.filter((server) => server.game === "quake3");
  };
  return findPlace(search, list, local);
}

/** A reader who isn't the host can only wait, or play elsewhere. */
const PLAYER_WORDS = {
  unreachable: "The game server didn't answer. Try again in a minute.",
  stopped: "The game server isn't running. Try again in a minute.",
};

/** What the page asks the server's host for (server.json, files.json, files/…), over the direct connection. */
export const hostGet =
  (get: Get, { base }: Pick<Quake3Place, "base">) =>
  (path: string, init: RequestInit = {}): Promise<Response> =>
    get(base + path, init);

/** The server as its host says it is now, or why it can't be joined. */
export async function loadPlace(get: Get, place: Pick<Quake3Place, "base" | "port">): Promise<ServerLoad> {
  const load = await loadServer(hostGet(get, place), PLAYER_WORDS);
  return load.kind === "ready" && load.server.port !== place.port
    ? { kind: "offline", message: "The game server sent an unexpected reply." }
    : load;
}
