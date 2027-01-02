// What every page that connects by itself does alike around its game's screen, on the site (sitePage.tsx) and in the desktop
// client (apps/client/src/renderer/directPage.tsx): the server as its host says it is now, the game's files, and the
// connection the game plays on. Each of those two adds what it keeps for a player, and the ways in and out.
import type { DirectGame } from "@nostalgia/protocol/joins";
import { keepOnDevice } from "@/lib/game/content/store";
import type { hostConnection } from "@/lib/game/transport/webTransport";
import { listPacks, loadPacks, openPackStore, type PackDeps, type PackList } from "@/lib/shared/packs";
import type { Place } from "../place";
import { hostGet, type LoadServer, loadPlace } from "./join";

/** What every game's server.json says that the pages need. */
export type DirectServer = {
  name: string;
  mode: string;
  map: string;
  players: number;
  slots: number;
  port: number;
  locked: boolean;
};

/** A game, as its page names it. */
export type PageGame<S extends DirectServer> = {
  id: DirectGame;
  modes: readonly { id: string; name: string; picture: string | null }[];
  /** What the page calls a mode that isn't among `modes`. */
  unknownMode?: string;
  /** Reads what the host says of the server. */
  load: LoadServer<S>;
};

export type Host = Pick<ReturnType<typeof hostConnection>, "get" | "open">;
type Install = Parameters<typeof loadPacks>[1];

/** The folder of the modes' pictures beside the page. */
const ART = "art";

type Options = {
  host: Host;
  /** Where the game's files are kept, or undefined where the browser keeps none. */
  caches: Pick<CacheStorage, "open"> | undefined;
  /** The address kept files have, on a page whose own can't be one (openPackStore). */
  packs?: string;
};

/** The server at `place` with what its page needs, or why it can't be joined. */
export async function openDirect<S extends DirectServer>(
  { id, modes, unknownMode = "", load }: PageGame<S>,
  place: Pick<Place<never>, "base" | "port">,
  { host, caches, packs }: Options,
) {
  const ask = () => loadPlace(load, host.get, place);
  const found = await ask();
  if (found.kind === "offline") return found;
  const { server } = found;
  const mode = modes.find((one) => one.id === server.mode);
  const get = hostGet(host.get, place);
  const store = openPackStore(caches, id, packs);
  const list = (signal: AbortSignal) => listPacks(get, signal);
  return {
    kind: "ready" as const,
    server,
    /** Asks the host for the server again. */
    ask,
    store,
    listPacks: list,
    /** For the screen. */
    screen: {
      server: { ...server, modeName: mode?.name ?? unknownMode },
      picture: mode?.picture ? `${ART}/${mode.picture}.webp` : null,
      look: async () => {
        const now = await ask();
        return now.kind === "ready" ? { map: now.server.map, players: now.server.players } : null;
      },
    },
    /** For the session, once the player has pressed Play. */
    session: () => ({
      // Open from here to the game's end: the packs come over the connection the game then plays on.
      transport: host.open(),
      listPacks: list,
      loadPacks: async (wanted: PackList, install: Install, deps: Pick<PackDeps, "signal" | "progress">) => {
        void keepOnDevice();
        await loadPacks(wanted, install, { ...deps, fetch: get, store: await store, parts: true });
      },
    }),
  };
}
