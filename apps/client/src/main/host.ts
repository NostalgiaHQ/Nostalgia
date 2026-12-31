// What the window asks of the main process (src/shared/api.ts), answered from this computer: the site's list, each
// server's ping and players, and a join made ready: a server's own files fetched and its content served to the
// game it runs on Xash3D, or its host's direct connection found for a page that connects by itself (Quake III Arena's).
// Electron stays out of it: main.ts gives it Electron's fetch and folders, and wires its answers to IPC.
import { join } from "node:path";
import { type BuildFile, buildFiles, GAME_CONTENT } from "@nostalgia/content/node";
import { PACK_FILES } from "../../../server/src/games/cs16/map-pack.ts";
import { type WebMod, type GoldSrcGame, type ListedGameServer, modOfGame, servicePath } from "@nostalgia/protocol";
import { type DirectGame, isDirect } from "@nostalgia/protocol/joins";
import { GAMES } from "../../../site/src/lib/servers";
import type { JoinCheck, Prepared, ServerListView } from "../shared/api";
import { type Probe, type ProbedPlayer, probePlayers, probeServer } from "./probe";
import { type ClientContent, createClientContent, type ServerContent } from "./content";
import type { GameFiles, GameSet } from "./game-files";
import { formatAddress, type Lookup, parseAddress, resolveAddress, type ServerAddress } from "./link";
import { type ClientPaths, serverFolder } from "./paths";
import { type SyncProgress, syncServerFiles } from "./server-files";
import { checkServerPassword } from "./server-password";
import type { ServerListSource } from "./servers";

type Fetch = (url: string, init: RequestInit & { signal: AbortSignal }) => Promise<Response>;

/** The content without a server, under app://nostalgia/content/local/: the game data and the map pack, which the
 * launcher's spray picker reads Half-Life's logos from. */
export const LOCAL_CONTENT = "local";

/** The set of game data each game plays from. */
export const SET_OF: Record<GoldSrcGame, GameSet> = { cs16: "cs16", hldm: "cs16", dod: "dod" };

/** Probes out at once: a long list is asked in turns, not with a socket per server at the same moment. */
export const PROBES_AT_ONCE = 16;

/** Runs tasks at most `limit` at once, the rest waiting their turn. */
function inLimit(limit: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    // A slot that frees up passes straight to the next waiting, so a task arriving meanwhile can't take it too.
    if (active < limit) active++;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}

export type ClientHostOptions = {
  paths: ClientPaths;
  /** The engine's and the games' client builds, Nostalgia's skies, and the folder with the base lists, where scripts/build.ts put them. */
  build: Record<BuildFile["from"] | "lists" | "skies", string>;
  gameFiles: Pick<GameFiles, "status">;
  list: ServerListSource;
  fetch: Fetch;
  lookup?: Lookup;
  probe?: typeof probeServer;
  players?: typeof probePlayers;
  sync?: typeof syncServerFiles;
};

export function createClientHost(options: ClientHostOptions) {
  const { paths, build, gameFiles, list, fetch, lookup, probe = probeServer, players = probePlayers } = options;
  /** The hosts a page that connects by itself may reach: those of the servers got ready for it. */
  const reachable = new Set<string>();
  const sync = options.sync ?? syncServerFiles;
  const limited = inLimit(PROBES_AT_ONCE);
  /** Each prepared server's content, by its folder's name. */
  const contents = new Map<string, ServerContent>();
  const made: Partial<Record<WebMod, { game: string; content: ClientContent }>> = {};

  /** The content for Valve's game data in `game`: made again when the game data moves (a folder chosen, say). */
  function clientContent(game: string, mod: WebMod): ClientContent {
    const kept = made[mod];
    if (kept?.game === game) return kept.content;
    if (kept) contents.clear();
    const content = createClientContent({
      mod,
      game,
      // The skies and the map pack are Counter-Strike's.
      ...(mod === "cstrike" ? { skies: build.skies, mapPack: join(paths.mapPack, PACK_FILES) } : {}),
      ...buildFiles(build, mod),
      baseList: join(build.lists, GAME_CONTENT[mod].baseList),
    });
    made[mod] = { game, content };
    return content;
  }

  function address(text: unknown): ServerAddress {
    const parsed = typeof text === "string" ? parseAddress(text) : undefined;
    if (!parsed) throw Error("That isn't a server address.");
    return parsed;
  }

  /** A game of the Xash3D engine's: the server's own files fetched into its folder, and its content served. */
  async function prepareGoldSrc(
    plays: GoldSrcGame,
    server: ServerAddress,
    listed: ListedGameServer | undefined,
    probing: Promise<Probe | undefined>,
    onProgress?: (progress: SyncProgress) => void,
  ): Promise<Prepared & { server: ServerAddress }> {
    const { games, mapPack } = gameFiles.status();
    const set = SET_OF[plays];
    const game = games[set];
    if (!game || (set === "cs16" && !mapPack)) throw Error("The game files aren't installed yet.");
    const folder = serverFolder(paths, server);
    const servicePort = listed ? listed.servicePort : "discover";
    const [files, answer] = await Promise.all([
      sync({ address: server, servicePort, folder, fetch, onProgress }).then(
        (result) => ({ kind: result.kind }),
        (error: unknown) => ({ kind: "failed" as const, message: (error as Error).message }),
      ),
      probing,
    ]);
    const name = `${server.host}_${server.port}`;
    contents.set(name, clientContent(game.folder, modOfGame(plays)).forServer(folder));
    return {
      game: plays,
      server,
      address: formatAddress(server),
      contentBase: `content/${name}/`,
      probe: answer ?? null,
      files,
    };
  }

  /**
   * A game whose page plays over the direct connection its host gives the site's list, and gets the game's files over it
   * too, so only a listed server can be joined.
   */
  function prepareDirect(
    game: DirectGame,
    server: ServerAddress,
    listed: ListedGameServer | undefined,
    answer: Probe | null,
  ): Prepared & { server: ServerAddress } {
    if (!listed)
      throw Error(
        `Nostalgia's server list doesn't have this ${GAMES[game].name} server right now, so Nostalgia can't join it.`,
      );
    const { servicePort, fingerprints } = listed;
    if (!servicePort || !fingerprints?.length)
      throw Error("This server takes no players from Nostalgia right now. Choose another server.");
    const origin = `https://${server.host}:${servicePort}`;
    reachable.add(origin);
    return {
      game,
      server,
      address: formatAddress(server),
      base: origin + servicePath(server.port),
      fingerprints,
      probe: answer,
    };
  }

  return {
    /** The content of the prepared server whose folder is named `name`, for app://nostalgia/content/<name>/. */
    content(name: string): ServerContent | undefined {
      if (name !== LOCAL_CONTENT) return contents.get(name);
      const { cs16, dod } = gameFiles.status().games;
      // Half-Life's logos are in either set.
      const own = cs16 ? clientContent(cs16.folder, "cstrike") : dod && clientContent(dod.folder, "dod");
      // No server's folder: a name that can't be a server's, as theirs are <ip>_<port>.
      return own?.forServer(join(paths.servers, LOCAL_CONTENT));
    },

    async list(refresh: boolean): Promise<ServerListView> {
      const result = await list.get(refresh);
      return { ...result, refreshAt: list.refreshAt() };
    },

    async probe(text: unknown): Promise<Probe | null> {
      const server = address(text);
      const game = list.find(formatAddress(server))?.game;
      return (await limited(() => probe(server.host, server.port, game))) ?? null;
    },

    async players(text: unknown): Promise<ProbedPlayer[] | null> {
      const server = address(text);
      const game = list.find(formatAddress(server))?.game;
      return (await limited(() => players(server.host, server.port, game))) ?? null;
    },

    /** Whether `password` is the server's, or null when its host can't be asked. */
    async checkPassword(text: unknown, password: unknown): Promise<JoinCheck | null> {
      if (typeof password !== "string" || password.length > 64) throw Error("That isn't a password.");
      const server = await resolveAddress(address(text), lookup);
      const listed = list.find(formatAddress(server));
      return checkServerPassword(server, listed ? listed.servicePort : "discover", password, fetch);
    },

    /** The origins a page that connects by itself may reach, for its policy (scheme.ts). */
    reachable: (): readonly string[] => [...reachable],

    /**
     * Gets a join to `text` (host:port) ready, in its game's way. Throws when the address isn't a server's, or when
     * the server can't be joined.
     */
    async prepare(
      text: unknown,
      onProgress?: (progress: SyncProgress) => void,
    ): Promise<Prepared & { server: ServerAddress }> {
      const server = await resolveAddress(address(text), lookup);
      const { servers } = await list.get();
      const listed = servers.find((entry) => entry.address === formatAddress(server));
      const probing = probe(server.host, server.port, listed?.game);
      const game = listed?.game ?? (await probing)?.game ?? "cs16";
      return isDirect(game)
        ? prepareDirect(game, server, listed, (await probing) ?? null)
        : prepareGoldSrc(game, server, listed, probing, onProgress);
    },
  };
}

export type ClientHost = ReturnType<typeof createClientHost>;
