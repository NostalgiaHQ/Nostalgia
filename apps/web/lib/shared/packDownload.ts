// A pack's way from the server into one buffer. It is hundreds of megabytes, so a connection that breaks, or falls silent,
// doesn't cost what has come: the page waits a little and goes on from there.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import type { Pack } from "./packs";
import { browserTurns } from "./turns";

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export type DownloadDeps = {
  fetch: Fetch;
  signal: AbortSignal;
  /**
   * The server sends a pack in parts, each asked for from where the last one ended (over the direct connection:
   * apps/server/src/games/idtech3/site.ts). The game then plays over that same connection, so when it breaks nothing is
   * left to try. Without it one answer is the whole pack.
   */
  parts?: boolean;
  /** Waits before the next try. A test has no time for it. */
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
};

export const BROKE_OFF = "The download broke off. Check your connection, then play again.";

/** With nothing for so long the page asks again. */
const SILENT_MS = 20_000;
/** The waits between tries that bring nothing, a minute in all. Whatever comes starts them over. */
const WAITS_MS: readonly number[] = [1000, 2000, 4000, 8000, 15_000, 15_000, 15_000];
/** What a proxy answers while the server behind it doesn't. */
const AWAY: ReadonlySet<number> = new Set([502, 503, 504]);

/** The connection broke. Another try may go on. */
class Broken extends Error {}

const later = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });

/** What one answer to `url` brings, as it comes. */
async function* bytes(
  url: string,
  { fetch, signal, parts }: DownloadDeps,
  failed: (why: string) => Error,
): AsyncGenerator<Uint8Array> {
  const silence = new AbortController();
  /** The network's own errors are in the browser's words, and never the player's fault. */
  async function heard<T>(said: Promise<T>): Promise<T> {
    const timer = parts ? undefined : setTimeout(() => silence.abort(), SILENT_MS);
    try {
      return await said;
    } catch (cause) {
      signal.throwIfAborted();
      throw new Broken(BROKE_OFF, { cause });
    } finally {
      clearTimeout(timer);
    }
  }
  // The page keeps the pack itself: the browser's own cache would hold a second copy.
  const init: RequestInit = { cache: "no-store", signal: AbortSignal.any([signal, silence.signal]) };
  const answer = await heard(fetch(url, init));
  if (AWAY.has(answer.status)) throw new Broken(BROKE_OFF);
  if (!answer.ok || !answer.body) throw failed(`the server answered ${answer.status}`);
  const reader = answer.body.getReader();
  try {
    for (;;) {
      const { done, value } = await heard(reader.read());
      if (done) return;
      yield value;
    }
  } finally {
    // One that is too long, or that nobody waits for any more.
    void reader.cancel().catch(() => {});
  }
}

/** The pack, whole and the one the server listed. `arrived` hears how many bytes have come since it last did. */
export async function download(
  deps: DownloadDeps,
  pack: Pack,
  arrived: (bytes: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  const { signal, parts, wait = later } = deps;
  const failed = (why: string) => Error(`${pack.name} didn't download: ${why}.`);
  const address = `files/${encodeURIComponent(pack.name)}?v=${encodeURIComponent(pack.tag)}`;
  const data = new Uint8Array(pack.size);
  // Hashed as it arrives: the browser's own digest would need the whole pack in memory twice.
  const hash = sha256.create();
  const turns = browserTurns();
  let at = 0;
  let told = 0;
  const tell = () => {
    if (at === told) return;
    arrived(at - told);
    told = at;
  };
  let tries = 0;
  while (at < data.length) {
    const from = at;
    try {
      for await (const chunk of bytes(parts || at > 0 ? `${address}&at=${at}` : address, deps, failed)) {
        if (at + chunk.length > data.length) throw failed("it is larger than the server said");
        data.set(chunk, at);
        hash.update(chunk);
        at += chunk.length;
        // From a server nearby the pieces come faster than they are hashed.
        if (turns.due()) {
          tell();
          await turns.give();
        }
      }
      // It answered, and has no more.
      if (at === from) throw failed("the server has no more of it");
    } catch (error) {
      if (!(error instanceof Broken) || parts) throw error;
      if (at > from) tries = 0;
      const ms = WAITS_MS[tries++];
      if (ms === undefined) throw error;
      tell();
      await wait(ms, signal);
    }
  }
  tell();
  if (bytesToHex(hash.digest()) !== pack.tag) throw failed("it isn't the file the server listed");
  return data;
}
