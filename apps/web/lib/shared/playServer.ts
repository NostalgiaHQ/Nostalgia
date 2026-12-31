// The server an id Tech 3 page joins, as it tells the page itself (server.json). Pure but for the fetch it is given.
import type { z } from "zod";

export type ServerLoad<Server> = { kind: "ready"; server: Server } | { kind: "offline"; message: string };

const offline = (message: string) => ({ kind: "offline", message }) as const;

/** What the page says when there is no server to join. */
export type OfflineWords = { unreachable: string; stopped: string };

/** On the server's own page, whose reader may be its host. */
const HOST_WORDS: OfflineWords = {
  unreachable: "The server's page didn't answer. Check that its container is running.",
  stopped: "The server isn't running. Start it on its page, then try again.",
};

/** The server to join, read as `shape` says, or why there is none. */
export async function loadPlayServer<Server>(
  shape: z.ZodType<Server>,
  get: (url: string) => Promise<Response>,
  words: OfflineWords = HOST_WORDS,
): Promise<ServerLoad<Server>> {
  let answer: Response;
  try {
    answer = await get("server.json");
  } catch {
    return offline(words.unreachable);
  }
  if (answer.status === 503) return offline(words.stopped);
  const read = answer.ok ? shape.safeParse(await answer.json().catch(() => null)) : undefined;
  return read?.success
    ? { kind: "ready", server: read.data }
    : offline(`The server's page couldn't say which server to join (${answer.status}).`);
}
