// The server the page joins, as it tells the page itself (server.json). Pure but for the fetch it is given.
import { z } from "zod";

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

export type ServerLoad = { kind: "ready"; server: PlayServer } | { kind: "offline"; message: string };

const offline = (text: string): ServerLoad => ({ kind: "offline", message: text });

/** What the page says when there is no server to join. */
export type OfflineWords = { unreachable: string; stopped: string };

/** On the server's own page, whose reader may be its host. */
const HOST_WORDS: OfflineWords = {
  unreachable: "The server's page didn't answer. Check that its container is running.",
  stopped: "The server isn't running. Start it on its page, then try again.",
};

/** The server to join, or why there is none. */
export async function loadServer(
  get: (url: string) => Promise<Response>,
  words: OfflineWords = HOST_WORDS,
): Promise<ServerLoad> {
  let answer: Response;
  try {
    answer = await get("server.json");
  } catch {
    return offline(words.unreachable);
  }
  if (answer.status === 503) return offline(words.stopped);
  const read = answer.ok ? PlayServer.safeParse(await answer.json().catch(() => null)) : undefined;
  return read?.success
    ? { kind: "ready", server: read.data }
    : offline(`The server's page couldn't say which server to join (${answer.status}).`);
}
