// The packs (.pk3) a player's game needs, as the server lists them (files.json), and their way to the engine: from this
// device where it has them, else from the server, kept for the next game. The full game's largest pack is 479 MB, so a
// pack is held once: it is read into one buffer of its size, which the engine's file system then takes as it is.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { z } from "zod";

const Pack = z.object({
  name: z.string().regex(/^(?!\.)[^/\\]{1,60}\.pk3$/i),
  size: z
    .number()
    .int()
    .positive()
    .max(2 ** 31 - 1),
  /** Its SHA-256. The site's page keeps packs of many hosts, so none may pass its own off as another's. */
  tag: z.string().regex(/^[0-9a-f]{64}$/),
});
/** files.json: apps/server/src/games/quake3/play.ts PlayFiles. */
export const PackList = z.object({
  base: z.string().regex(/^[a-z0-9_-]{1,32}$/i),
  packs: z.array(Pack).min(1).max(256),
});
export type Pack = z.infer<typeof Pack>;
export type PackList = z.infer<typeof PackList>;

export type PackProgress = {
  /** Bytes ready, from this device or the server. */
  received: number;
  total: number;
  /** Bytes this game has to download: 0 when every pack was here. */
  download: number;
  /** The pack on its way now, or null between them and when all are ready. */
  name: string | null;
};

/** Packs on this device. */
export type PackStore = {
  get(base: string, pack: Pack): Promise<Uint8Array<ArrayBuffer> | undefined>;
  has(base: string, pack: Pack): Promise<boolean>;
  /** Keeps a pack in place of older copies of it. A full disk only means no keeping. */
  put(base: string, pack: Pack, data: Uint8Array<ArrayBuffer>): Promise<void>;
};

const CACHE = "frag16-quake3-v1";
const FOLDER = "/__frag16-quake3/";

const packPath = (base: string, name: string) => `${FOLDER}${base}/${encodeURIComponent(name)}`;
const packKey = (base: string, pack: Pack) => `${packPath(base, pack.name)}?${encodeURIComponent(pack.tag)}`;

const nothing: PackStore = {
  get: async () => undefined,
  has: async () => false,
  put: async () => {},
};

/** The browser's Cache Storage as a pack store; without it (a private window, plain http) nothing is kept. */
export async function openPackStore(storage: Pick<CacheStorage, "open"> | undefined): Promise<PackStore> {
  const cache = await storage?.open(CACHE).catch(() => undefined);
  if (!cache) return nothing;
  return {
    async has(base, pack) {
      return (await cache.match(packKey(base, pack))) !== undefined;
    },
    async get(base, pack) {
      const hit = await cache.match(packKey(base, pack));
      if (!hit) return undefined;
      const data = new Uint8Array(await hit.arrayBuffer());
      return data.length === pack.size ? data : undefined;
    },
    async put(base, pack, data) {
      try {
        for (const old of await cache.keys(packPath(base, pack.name), { ignoreSearch: true })) await cache.delete(old);
        await cache.put(
          packKey(base, pack),
          new Response(data, { headers: { "Content-Type": "application/octet-stream" } }),
        );
      } catch (error) {
        console.warn("[quake3] this device couldn't keep a pack; it will download again next time:", error);
      }
    },
  };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** The server's list of packs. */
export async function listPacks(fetch: Fetch, signal: AbortSignal): Promise<PackList> {
  const answer = await fetch("files.json", { cache: "no-store", signal });
  const list = answer.ok ? PackList.safeParse(await answer.json().catch(() => null)) : undefined;
  if (!list?.success) throw Error("The server couldn't say which game files it runs on.");
  return list.data;
}

async function download(
  { fetch, signal, parts }: Pick<PackDeps, "fetch" | "signal" | "parts">,
  pack: Pack,
  arrived: (bytes: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  const failed = (why: string) => Error(`${pack.name} didn't download: ${why}.`);
  const address = `files/${encodeURIComponent(pack.name)}?v=${encodeURIComponent(pack.tag)}`;
  const data = new Uint8Array(pack.size);
  // Hashed as it arrives: the browser's own digest would need the whole pack in memory twice.
  const hash = sha256.create();
  let at = 0;
  for (;;) {
    const from = at;
    // The page keeps the pack itself: the browser's own cache would hold a second copy.
    const answer = await fetch(parts ? `${address}&at=${at}` : address, { cache: "no-store", signal });
    if (!answer.ok || !answer.body) throw failed(`the server answered ${answer.status}`);
    const reader = answer.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (at + value.length > data.length) {
        await reader.cancel();
        throw failed("it is larger than the server said");
      }
      data.set(value, at);
      hash.update(value);
      at += value.length;
      arrived(value.length);
    }
    // An empty part ends it too: the server has no more.
    if (!parts || at === from || at === data.length) break;
  }
  if (at !== data.length) throw failed("the connection ended early");
  if (bytesToHex(hash.digest()) !== pack.tag) throw failed("it isn't the file the server listed");
  return data;
}

export type PackDeps = {
  fetch: Fetch;
  store: PackStore;
  signal: AbortSignal;
  progress: (progress: PackProgress) => void;
  /**
   * The server sends a pack in parts, each asked for from where the last one ended (over the direct connection:
   * apps/server/src/games/quake3/site.ts). Without it one answer is the whole pack.
   */
  parts?: boolean;
};

/** Every pack of `list`, one after another, each given to `install` as soon as it is whole. */
export async function loadPacks(
  { base, packs }: PackList,
  install: (pack: Pack, data: Uint8Array<ArrayBuffer>) => void,
  { store, progress, ...from }: PackDeps,
): Promise<void> {
  const { signal } = from;
  const here = await Promise.all(packs.map((pack) => store.has(base, pack)));
  const total = packs.reduce((sum, pack) => sum + pack.size, 0);
  let missing = packs.reduce((sum, pack, i) => sum + (here[i] ? 0 : pack.size), 0);
  let received = 0;
  const tell = (name: string | null) => progress({ received, total, download: missing, name });
  for (const [i, pack] of packs.entries()) {
    signal.throwIfAborted();
    tell(pack.name);
    let data = here[i] ? await store.get(base, pack) : undefined;
    if (data) received += pack.size;
    else {
      // It was here a moment ago: the browser cleared it, or it is cut short.
      if (here[i]) missing += pack.size;
      data = await download(from, pack, (bytes) => {
        received += bytes;
        tell(pack.name);
      });
      await store.put(base, pack, data);
    }
    signal.throwIfAborted();
    install(pack, data);
  }
  tell(null);
}
