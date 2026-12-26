// The server the page joins, as it tells the page itself (server.json). Pure but for the fetch it is given.
import { z } from "zod";

/** server.json: apps/server/src/games/quake3/play.ts Quake3PlayServer. */
const PlayServer = z.object({
  game: z.literal("quake3"),
  mode: z.enum(["q3ffa", "q3tdm", "q3duel", "q3ctf"]),
  name: z.string(),
  map: z.string(),
  players: z.number().int().nonnegative(),
  slots: z.number().int().positive(),
});
export type PlayServer = z.infer<typeof PlayServer>;

export type ServerLoad = { kind: "ready"; server: PlayServer } | { kind: "offline"; message: string };

const offline = (text: string): ServerLoad => ({ kind: "offline", message: text });

/** The server to join, or why there is none. */
export async function loadServer(get: (url: string) => Promise<Response>): Promise<ServerLoad> {
  let answer: Response;
  try {
    answer = await get("server.json");
  } catch {
    return offline("The server's page didn't answer. Check that its container is running.");
  }
  if (answer.status === 503) return offline("The server isn't running. Start it on its page, then try again.");
  const read = answer.ok ? PlayServer.safeParse(await answer.json().catch(() => null)) : undefined;
  return read?.success
    ? { kind: "ready", server: read.data }
    : offline(`The server's page couldn't say which server to join (${answer.status}).`);
}
