// The server the page joins, as it tells the page itself (server.json). Pure but for the fetch it is given.
import * as z from "zod";
import { loadPlayServer, type OfflineWords, type ServerLoad as Load } from "../shared/playServer";

/** server.json: apps/server/src/games/et/play.ts EtPlayServer. */
const PlayServer = z.object({
  game: z.literal("et"),
  mode: z.enum(["etobj"]),
  name: z.string().max(128),
  map: z.string().max(64),
  players: z.number().int().nonnegative(),
  slots: z.number().int().positive(),
  port: z.number().int(),
  /** Players need its password to join. */
  locked: z.boolean().default(false),
});
export type PlayServer = z.infer<typeof PlayServer>;

export type ServerLoad = Load<PlayServer>;

/** The server to join, or why there is none. */
export const loadServer = (get: (url: string) => Promise<Response>, words?: OfflineWords): Promise<ServerLoad> =>
  loadPlayServer(PlayServer, get, words);
