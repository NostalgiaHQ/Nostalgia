// The server the page joins, as it tells the page itself (server.json). Pure but for the fetch it is given.
import * as z from "zod";
import { loadPlayServer, type OfflineWords, type ServerLoad as Load } from "../shared/playServer";

/** server.json: apps/server/src/games/quake3/play.ts Quake3PlayServer. */
const PlayServer = z.object({
  game: z.literal("quake3"),
  mode: z.enum(["q3ffa", "q3tdm", "q3duel", "q3ctf"]),
  name: z.string().max(128),
  map: z.string().max(64),
  players: z.number().int().nonnegative(),
  slots: z.number().int().positive(),
  port: z.number().int(),
  /** Players bring their own copy of the full game's main pack (ownFile.ts). */
  ownFiles: z.boolean().default(false),
  /** Players need its password to join. Servers from before there were any don't say. */
  locked: z.boolean().default(false),
});
export type PlayServer = z.infer<typeof PlayServer>;

export type ServerLoad = Load<PlayServer>;

/** The server to join, or why there is none. */
export const loadServer = (get: (url: string) => Promise<Response>, words?: OfflineWords): Promise<ServerLoad> =>
  loadPlayServer(PlayServer, get, words);
