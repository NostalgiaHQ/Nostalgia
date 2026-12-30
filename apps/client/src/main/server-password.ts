// Asking a server's host whether a password is the server's, before anything is fetched or the game opens. It goes to that
// host alone, in the request's body, over plain HTTP: the game itself sends it no safer (UDP, unencrypted).
import { DEFAULT_SERVICES_PORT, JOIN_CHECK_PATH, type JoinCheck, readJoinCheck } from "@nostalgia/protocol";
import type { ServerAddress } from "./link";
import { downloadBase } from "./server-files";

const TIMEOUT_MS = 4000;

type Post = (
  url: string,
  init: { method: "POST"; headers: Record<string, string>; body: string; redirect: "error"; signal: AbortSignal },
) => Promise<Response>;

/** What the host says, or null when it can't be asked (not Nostalgia Server, or an older one): the game then finds out. */
export async function checkServerPassword(
  address: ServerAddress,
  servicePort: number | "discover" | undefined,
  password: string,
  post: Post,
): Promise<JoinCheck | null> {
  const bases =
    servicePort === "discover"
      ? [downloadBase(address, DEFAULT_SERVICES_PORT), downloadBase(address)]
      : [downloadBase(address, servicePort)];
  for (const base of bases) {
    try {
      const answer = await post(base + JOIN_CHECK_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
        // To this host and no other.
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const check = answer.ok ? readJoinCheck(await answer.json()) : undefined;
      if (check) return check;
    } catch {
      // Nothing there: the next place, if any.
    }
  }
  return null;
}
