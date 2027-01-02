// The OpenArena server the page joins, as it tells the page itself (server.json). Pure but for the fetch it is given.
import * as z from "zod";
import type { Place } from "../shared/mapPacks";
import { loadPlayServer, type OfflineWords, type ServerLoad as Load } from "../shared/playServer";

/** A map's name goes into addresses and console lines, so it is only what a map's file may be called. */
const MapName = z.string().regex(/^[\w+.-]{1,60}$/);

/** server.json: apps/server/src/games/openarena/play.ts OpenArenaPlayServer. */
const PlayServer = z.object({
  game: z.literal("openarena"),
  mode: z.string(),
  name: z.string(),
  map: MapName,
  next: MapName.nullish(),
  players: z.number(),
  slots: z.number(),
  port: z.number(),
  locked: z.boolean().default(false),
});
export type PlayServer = z.infer<typeof PlayServer>;
export type ServerLoad = Load<PlayServer>;

/** The server to join, or why there is none. */
export const loadServer = (get: (url: string) => Promise<Response>, words?: OfflineWords): Promise<ServerLoad> =>
  loadPlayServer(PlayServer, get, words);

/** Where the server is, for the packs of its maps. */
export const placeIn = (load: ServerLoad): Place | null =>
  load.kind === "ready" ? { map: load.server.map, next: load.server.next ?? null } : null;
