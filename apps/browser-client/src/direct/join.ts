// The server of a game whose page connects by itself (packages/protocol/src/joins.ts): from the site's list, then as its
// host says it is now. Each game's page has its own reader for what the host answers.
import { ALL_GAMES_QUERY, type ListedGameServer, readGameServers, REGISTRY_PATH } from "@nostalgia/protocol";
import type { DirectGame } from "@nostalgia/protocol/joins";
import type { OfflineWords, ServerLoad } from "@/lib/shared/playServer";
import { findPlace, type Get, type Place } from "../place";

type Entry<G extends DirectGame> = Extract<ListedGameServer, { game: G }>;
export type DirectPlace<G extends DirectGame> = Place<Entry<G>>;

/** The listed server of `game` that the page's query names. */
export function directPlace<G extends DirectGame>(
  game: G,
  search: string,
  get: Get,
  local = false,
): Promise<DirectPlace<G> | undefined> {
  const list = async () => {
    const response = await get(REGISTRY_PATH + ALL_GAMES_QUERY, { cache: "no-store", redirect: "error" });
    if (!response.ok) return [];
    const { servers } = readGameServers(await response.json());
    return servers.filter((server): server is Entry<G> => server.game === game);
  };
  return findPlace(search, list, local);
}

/** A reader who isn't the host can only wait, or play elsewhere. */
const PLAYER_WORDS: OfflineWords = {
  unreachable: "The game server didn't answer. Try again in a minute.",
  stopped: "The game server isn't running. Try again in a minute.",
};

/** What the page asks the server's host for (server.json, files.json, files/…), over the direct connection. */
export const hostGet =
  (get: Get, { base }: Pick<Place<never>, "base">) =>
  (path: string, init: RequestInit = {}): Promise<Response> =>
    get(base + path, init);

/** Reads the server with its game's own `load`. */
export type LoadServer<Server> = (
  get: (path: string) => Promise<Response>,
  words: OfflineWords,
) => Promise<ServerLoad<Server>>;

/** The server as its host says it is now, or why it can't be joined. */
export async function loadPlace<Server extends { port: number }>(
  load: LoadServer<Server>,
  get: Get,
  place: Pick<Place<never>, "base" | "port">,
): Promise<ServerLoad<Server>> {
  const found = await load(hostGet(get, place), PLAYER_WORDS);
  return found.kind === "ready" && found.server.port !== place.port
    ? { kind: "offline", message: "The game server sent an unexpected reply." }
    : found;
}
