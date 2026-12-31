// The packs (.pk3) a player's id Tech 3 game needs, as the server lists them (files.json), and their way to the engine:
// from this device where it has them, else from the server, kept for the next game. Quake III Arena's largest pack is
// 479 MB, so a pack is held once: it is read into one buffer of its size, which the engine's file system then takes as it
// is.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { z } from "zod";

const Folder = z.string().regex(/^[a-z0-9_-]{1,32}$/i);

const Pack = z.object({
  name: z.string().regex(/^(?!\.)[^/\\]{1,60}\.pk3$/i),
  size: z
    .number()
    .int()
    .positive()
    .max(2 ** 31 - 1),
  /** Its SHA-256. The site's page keeps packs of many hosts, so none may pass its own off as another's. */
  tag: z.string().regex(/^[0-9a-f]{64}$/),
  /** The server doesn't send it: players bring their own copy (ownFile.ts), which has to be the same file. */
  own: z.boolean().optional(),
  /** The folder the engine reads it from, where that isn't the list's `base`. */
  folder: Folder.optional(),
});
/** files.json: apps/server/src/games/idtech3/packs.ts PlayFiles. */
export const PackList = z.object({
  base: Folder,
  packs: z.array(Pack).min(1).max(256),
});
export type Pack = z.infer<typeof Pack>;
export type PackList = z.infer<typeof PackList>;

/** The folder of the game a pack belongs in. */
export const folderOf = ({ base }: Pick<PackList, "base">, pack: Pack): string => pack.folder ?? base;

export type PackProgress = {
  /** Bytes ready, from this device or the server. */
  received: number;
  total: number;
  /** Bytes this game has to download: 0 when every pack was here. */
  download: number;
  /** The pack on its way now, or null between them and when all are ready. */
  name: string | null;
};

/** Packs on this device, by the folder of the game each belongs in. */
export type PackStore = {
  get(folder: string, pack: Pack): Promise<Uint8Array<ArrayBuffer> | undefined>;
  has(folder: string, pack: Pack): Promise<boolean>;
  /** Keeps a pack in place of older copies of it. A full disk only means no keeping. */
  put(folder: string, pack: Pack, data: Uint8Array<ArrayBuffer>): Promise<void>;
  /**
   * Keeps the player's own copy, which no server's pack of the same name replaces. Where the device can't, `file` is
   * read again for each game while the page is open, and the answer is false.
   */
  keep(folder: string, pack: Pack, file: Blob, arrived: (bytes: number) => void): Promise<boolean>;
  remove(folder: string, pack: Pack): Promise<void>;
};

/** Marks the player's own copy among the kept packs. */
const OWN = "x-nostalgia-own";
const TYPE = { "Content-Type": "application/octet-stream" };

/** `file`'s contents, telling `arrived` as they are read. */
const counted = (file: Blob, arrived: (bytes: number) => void): ReadableStream<Uint8Array<ArrayBuffer>> =>
  file.stream().pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        arrived(chunk.length);
        controller.enqueue(chunk);
      },
    }),
  );

/**
 * The browser's Cache Storage as the pack store of `game`; without it (a private window, plain http) nothing is kept.
 * Each game's cache goes by its name, so a changed name leaves the packs players already have behind. Cache Storage takes
 * http(s) addresses only, so a page of another scheme (the game client's) names a `site` for the packs to be under.
 */
export async function openPackStore(
  storage: Pick<CacheStorage, "open"> | undefined,
  game: string,
  site = "",
): Promise<PackStore> {
  const cache = await storage?.open(`nostalgia-${game}-v1`).catch(() => undefined);
  /** The player's own files that the device couldn't keep, while the page is open. */
  const held = new Map<string, Blob>();
  const packPath = (folder: string, name: string) =>
    `${site}/__nostalgia-${game}/${folder}/${encodeURIComponent(name)}`;
  const packKey = (folder: string, pack: Pack) => `${packPath(folder, pack.name)}?${encodeURIComponent(pack.tag)}`;

  /** Makes room for a pack: older copies of it go, except the player's own. */
  async function clear(kept: Cache, folder: string, pack: Pack): Promise<void> {
    for (const old of await kept.keys(packPath(folder, pack.name), { ignoreSearch: true }))
      if (!(await kept.match(old))?.headers.has(OWN)) await kept.delete(old);
  }

  return {
    async has(folder, pack) {
      const key = packKey(folder, pack);
      return held.has(key) || (await cache?.match(key)) !== undefined;
    },
    async get(folder, pack) {
      const key = packKey(folder, pack);
      const hit = held.get(key) ?? (await cache?.match(key));
      if (!hit) return undefined;
      const data = new Uint8Array(await hit.arrayBuffer());
      return data.length === pack.size ? data : undefined;
    },
    async keep(folder, pack, file, arrived) {
      const key = packKey(folder, pack);
      try {
        if (!cache) throw Error("this browser window keeps nothing");
        await clear(cache, folder, pack);
        await cache.put(key, new Response(counted(file, arrived), { headers: { ...TYPE, [OWN]: "1" } }));
        return true;
      } catch (error) {
        console.warn(`[${game}] this device couldn't keep the player's own file:`, error);
        held.set(key, file);
        return false;
      }
    },
    async remove(folder, pack) {
      const key = packKey(folder, pack);
      held.delete(key);
      await cache?.delete(key);
    },
    async put(folder, pack, data) {
      if (!cache) return;
      try {
        await clear(cache, folder, pack);
        await cache.put(packKey(folder, pack), new Response(data, { headers: TYPE }));
      } catch (error) {
        console.warn(`[${game}] this device couldn't keep a pack; it will download again next time:`, error);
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
   * apps/server/src/games/idtech3/site.ts). Without it one answer is the whole pack.
   */
  parts?: boolean;
};

/** The server never sends such a pack, so asking for it would only fail later. */
const needsOwn = ({ name }: Pack) => Error(`This server needs your own copy of ${name}. Play again to add it.`);

/** Every pack of `list`, one after another, each given to `install` as soon as it is whole. */
export async function loadPacks(
  list: PackList,
  install: (pack: Pack, data: Uint8Array<ArrayBuffer>) => void,
  { store, progress, ...from }: PackDeps,
): Promise<void> {
  const { signal } = from;
  const { packs } = list;
  const here = await Promise.all(packs.map((pack) => store.has(folderOf(list, pack), pack)));
  const lacking = packs.find((pack, i) => pack.own && !here[i]);
  if (lacking) throw needsOwn(lacking);
  const total = packs.reduce((sum, pack) => sum + pack.size, 0);
  let missing = packs.reduce((sum, pack, i) => sum + (here[i] ? 0 : pack.size), 0);
  let received = 0;
  const tell = (name: string | null) => progress({ received, total, download: missing, name });
  for (const [i, pack] of packs.entries()) {
    signal.throwIfAborted();
    tell(pack.name);
    let data = here[i] ? await store.get(folderOf(list, pack), pack) : undefined;
    if (data) received += pack.size;
    else {
      if (pack.own) throw needsOwn(pack);
      // It was here a moment ago: the browser cleared it, or it is cut short.
      if (here[i]) missing += pack.size;
      data = await download(from, pack, (bytes) => {
        received += bytes;
        tell(pack.name);
      });
      await store.put(folderOf(list, pack), pack, data);
    }
    signal.throwIfAborted();
    install(pack, data);
  }
  tell(null);
}
