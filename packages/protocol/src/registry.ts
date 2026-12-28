import { z } from "zod";
import type { GameMod } from "./content";

// The server registry at frag16.com: a public Nostalgia Server registers when it comes online and unregisters when it
// stops. The registry checks that the server answers from the internet before it lists it, and checks again every
// few minutes. Workers can't send UDP, so the check is an HTTP request to the server's status reply over TCP.

/** Where the registry takes registrations and serves the list. */
export const REGISTRY_PATH = "/api/servers";
/** The requesting player's approximate country, separate from the shared, cached server list. */
export const COUNTRY_PATH = "/api/country";
export const CountryReply = z.object({
  country: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable(),
});
export type CountryReply = z.infer<typeof CountryReply>;
/** The server's status reply, on the TCP services port. */
export const STATUS_PATH = "/nostalgia/status";
/** How often the registry checks each listed server, in seconds. */
export const CHECK_INTERVAL = 180;
/** How often a listed server registers again, in seconds, so it comes back after the registry dropped it. */
export const REREGISTER_INTERVAL = 30 * 60;

/** A one-time value the registry sends with each check; the reply must carry it back. */
export const Nonce = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

/** Add to REGISTRY_PATH for every game's servers. Without it the list has Counter-Strike's only (see ServerList). */
export const ALL_GAMES_QUERY = "?games=all";

/** The games a listed server can run, by the ids its status reply names them with. An id is never renamed or reused. */
export const LISTED_GAMES = ["cs16", "quake3", "hldm"] as const;
export const ListedGame = z.enum(LISTED_GAMES);
export type ListedGame = z.infer<typeof ListedGame>;

/**
 * Counter-Strike's game modes, by the ids a server's status reply names them with: classic, Zombie Plague, and
 * Warcraft 3 Frozen Throne. Servers since 0.1.0 send these, so an id is never renamed or reused; a new mode is added at
 * the end.
 */
export const GAME_MODES = ["classic", "zombie", "war3", "csdm", "gungame"] as const;
export const GameMode = z.enum(GAME_MODES);
export type GameMode = z.infer<typeof GameMode>;

/** A listed server's mode when it sent none, or one this registry doesn't know yet (a newer release's). */
export const UNKNOWN_MODE = "unknown";
/** A mode on Counter-Strike's list: one of GAME_MODES, or UNKNOWN_MODE. */
export const ListedMode = z.enum([...GAME_MODES, UNKNOWN_MODE]);
export type ListedMode = z.infer<typeof ListedMode>;

/** Quake III Arena's modes, as GAME_MODES are Counter-Strike's: free for all, team deathmatch, tournament and flags. */
export const QUAKE3_MODES = ["q3ffa", "q3tdm", "q3duel", "q3ctf"] as const;
export const ListedQuake3Mode = z.enum([...QUAKE3_MODES, UNKNOWN_MODE]);
export type ListedQuake3Mode = z.infer<typeof ListedQuake3Mode>;

/** Half-Life's modes: deathmatch, deathmatch in teams, Instagib, Last Man Standing and Capture the Flag. */
export const HLDM_MODES = ["hlffa", "hltdm", "hlinstagib", "hllms", "hlctf"] as const;
export const ListedHldmMode = z.enum([...HLDM_MODES, UNKNOWN_MODE]);
export type ListedHldmMode = z.infer<typeof ListedHldmMode>;

/** A mode of a game the Xash3D engine runs, Counter-Strike's or Half-Life's: one play page plays both. */
export type GoldSrcMode = ListedMode | ListedHldmMode;
/** The game folder a server of `mode` runs, for the engine and its content. */
export const modOf = (mode: string | undefined): GameMod =>
  HLDM_MODES.some((known) => known === mode) ? "valve" : "cstrike";

/** Which of Quake III Arena's files a server runs on: the free demo's, or the full game's. */
export const Edition = z.enum(["demo", "full"]);
export type Edition = z.infer<typeof Edition>;

/** A mode as a Counter-Strike or Half-Life server's play page reports it: a missing or unknown one is UNKNOWN_MODE. */
export const ReportedMode = z.enum([...GAME_MODES, ...HLDM_MODES, UNKNOWN_MODE]).catch(UNKNOWN_MODE);
/** A mode of any game, as a server's status reports it: one that's unknown doesn't keep the server off the list. */
export const ReportedGameMode = z
  .enum([...GAME_MODES, ...QUAKE3_MODES, ...HLDM_MODES, UNKNOWN_MODE])
  .catch(UNKNOWN_MODE);

const Port = z.int().min(1024).max(65535);
const services = {
  servicePort: Port.optional(),
  /** SHA-256 of the current and upcoming WebTransport certificates. */
  fingerprints: z
    .array(z.string().regex(/^[a-f0-9]{64}$/))
    .min(1)
    .max(2)
    .optional(),
};

/** POST /api/servers. The address is the one the request came from; only the port is the server's to say. */
export const RegisterRequest = z
  .object({
    port: Port,
    ...services,
  })
  .refine(({ port, servicePort, fingerprints }) => port !== servicePort && (!fingerprints || !!servicePort));
export type RegisterRequest = z.infer<typeof RegisterRequest>;

/** 201 from POST /api/servers. `token` unregisters it (DELETE /api/servers/{id}, Authorization: Bearer). */
export const RegisterResponse = z.object({
  id: z.string(),
  token: z.string(),
  /** Seconds until the server should register again. */
  interval: z.int().min(60),
  /**
   * The IPv4 address the server is listed at, the one the request came from: where players reach it, which it names
   * as the place their games download a map's files from (sv_downloadurl).
   */
  address: z.string(),
});
export type RegisterResponse = z.infer<typeof RegisterResponse>;

/** Why a registration was refused, with a message for the host's console. */
export const RegisterError = z.object({
  error: z.enum(["invalid", "ipv6", "limit", "unreachable", "reply"]),
  message: z.string(),
});
export type RegisterError = z.infer<typeof RegisterError>;

/** GET {STATUS_PATH}?nonce=…: what the server says about itself, all of it public. */
export const StatusReply = z.object({
  ...services,
  nonce: Nonce,
  name: z.string().trim().min(1).max(64),
  map: z.string().regex(/^[A-Za-z0-9_\-.]{1,32}$/),
  /** People and bots. */
  players: z.int().min(0).max(64),
  bots: z.int().min(0).max(64),
  slots: z.int().min(1).max(64),
  /** Servers from before there was a second game send none. */
  game: ListedGame.default("cs16"),
  mode: ReportedGameMode,
  edition: Edition.optional().catch(undefined),
  version: z.string().max(32),
});
export type StatusReply = z.infer<typeof StatusReply>;

/** One Counter-Strike server in GET /api/servers. Times are in milliseconds. */
export const ListedServer = z.object({
  ...services,
  id: z.string(),
  /** ip:port, for a Xash3D client's `connect`. */
  address: z.string(),
  /** Two-letter country of the address, when Cloudflare knows it. */
  country: z.string().length(2).nullable(),
  name: z.string(),
  map: z.string(),
  players: z.int(),
  bots: z.int(),
  slots: z.int(),
  mode: ListedMode,
  version: z.string(),
  /** When it registered. */
  since: z.number(),
  /** When the registry last heard from it. */
  checkedAt: z.number(),
});
export type ListedServer = z.infer<typeof ListedServer>;

/**
 * GET /api/servers: Counter-Strike's servers. Released desktop clients and play pages check the whole reply against
 * this, so one server with a mode they don't know would cost them the list: another game's servers never go in it.
 */
export const ServerList = z.object({
  servers: z.array(ListedServer),
  generatedAt: z.number(),
});
export type ServerList = z.infer<typeof ServerList>;

/** One server in GET /api/servers?games=all, told apart by its game. */
export const ListedGameServer = z.discriminatedUnion("game", [
  ListedServer.extend({ game: z.literal("cs16") }),
  ListedServer.extend({ game: z.literal("quake3"), mode: ListedQuake3Mode, edition: Edition.optional() }),
  ListedServer.extend({ game: z.literal("hldm"), mode: ListedHldmMode }),
]);
export type ListedGameServer = z.infer<typeof ListedGameServer>;

/** GET /api/servers?games=all: every game's servers. */
export const GameServerList = z.object({
  servers: z.array(ListedGameServer),
  generatedAt: z.number(),
});
export type GameServerList = z.infer<typeof GameServerList>;

const AnyServers = z.object({ servers: z.array(z.unknown()), generatedAt: z.number() });

/**
 * The servers of a GET /api/servers?games=all reply that this release knows, for a player's client to read it with: a
 * server of a later game or mode is left out, and costs nobody the rest. Throws for a reply that isn't a list.
 */
export function readGameServers(body: unknown): GameServerList {
  const { servers, generatedAt } = AnyServers.parse(body);
  const known = servers.flatMap((server) => {
    const read = ListedGameServer.safeParse(server);
    return read.success ? [read.data] : [];
  });
  return { servers: known, generatedAt };
}
