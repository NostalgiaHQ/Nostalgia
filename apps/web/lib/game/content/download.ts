// Fetches the files of a join plan with a few parallel downloads, verifies each against its SHA-256, hands the bytes
// on, and keeps them on the device meanwhile. Cached files come straight from the device.
import type { Transport } from "../transport/types";
import { canUnpack, type Unit, units, unpack } from "./bundles";
import { IntegrityError, sha256Hex } from "./hash";
import type { Bundle, Item } from "./plan";
import type { ContentStore } from "./store";

export { IntegrityError, sha256Hex } from "./hash";

/** Streams one file, reporting bytes as they arrive, and checks its size and hash. */
async function fetchVerified(
  url: string,
  item: Item,
  onBytes: (n: number) => void,
  signal: AbortSignal,
  fetchContent?: Transport["fetchContent"],
): Promise<Uint8Array> {
  const res = await (item.base ? fetch : (fetchContent ?? fetch))(url, { signal, cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`Download failed (HTTP ${res.status}): ${label(item)}`);
  const out = new Uint8Array(item.size);
  let at = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > out.length) throw new IntegrityError(`${label(item)} is larger than expected`);
    out.set(value, at);
    at += value.length;
    onBytes(value.length);
  }
  if (at !== item.size) throw new IntegrityError(`${label(item)} is incomplete (${at} of ${item.size} bytes)`);
  if ((await sha256Hex(out)) !== item.sha256) throw new IntegrityError(`${label(item)} doesn't match its checksum`);
  return out;
}

const label = (item: Item) => (item.target.kind === "module" ? `${item.target.name} module` : item.target.path);

/** How many bytes may wait for the device to keep them before the next download waits too: each is in memory till then. */
const MAX_STORING = 32 * 1024 * 1024;

export type DownloadOptions = {
  base: string;
  /** Compressed downloads that hold many of the items (plan.ts). Any that fails is made up for file by file. */
  bundles?: readonly Bundle[];
  store: ContentStore;
  signal: AbortSignal;
  concurrency?: number;
  maxStoring?: number;
  fetchContent?: Transport["fetchContent"];
  /** Bytes became available for `item` (downloaded or read from the device); fewer than none when they have to come again. */
  onBytes: (item: Item, bytes: number) => void;
  /** The file is complete and verified. May wait (the engine's file system isn't ready yet). */
  onItem: (item: Item, data: Uint8Array) => Promise<void> | void;
};

/**
 * Loads every item, `concurrency` downloads at a time, in plan order. Fails on the first error. It doesn't wait for the
 * device to keep the last files.
 */
export async function download(
  items: readonly Item[],
  {
    base,
    bundles = [],
    store,
    signal,
    fetchContent,
    concurrency = 8,
    maxStoring = MAX_STORING,
    onBytes,
    onItem,
  }: DownloadOptions,
): Promise<void> {
  const queue = units(items, canUnpack() ? bundles : []);
  const folder = (url: string) => (url.endsWith("/") ? url : url + "/");

  const storing = new Set<Promise<void>>();
  let waiting = 0;
  /** Starts keeping a file on the device. */
  function keep(sha256: string, data: Uint8Array): void {
    waiting += data.length;
    // A file that can't be kept is downloaded again next time.
    const stored: Promise<void> = store
      .put(sha256, data)
      .catch(() => {})
      .finally(() => {
        waiting -= data.length;
        storing.delete(stored);
      });
    storing.add(stored);
  }
  /** Waits while too much is still to be kept. */
  async function roomToStore(): Promise<void> {
    // oxlint-disable-next-line no-unmodified-loop-condition -- each file that is kept makes `waiting` smaller (keep)
    while (waiting > maxStoring) await Promise.race(storing);
  }

  async function single(item: Item): Promise<void> {
    let data = item.cached ? await store.get(item.sha256) : undefined;
    if (data) onBytes(item, data.length);
    else {
      // An item of the page's own build (plan.ts Builds) is under its base, the rest under the content host's.
      data = await fetchVerified(
        folder(item.base ?? base) + item.url,
        item,
        (n) => onBytes(item, n),
        signal,
        fetchContent,
      );
      keep(item.sha256, data);
    }
    await onItem(item, data);
  }

  /** Takes a bundle's files. Those it didn't bring, whatever the reason, go back in the queue one by one. */
  async function several({ bundle, items: wanted }: Extract<Unit, { bundle: Bundle }>): Promise<void> {
    const got = wanted.map(() => 0);
    const left = new Set(wanted.flatMap((same, i) => (same.length ? [i] : [])));
    const count = (index: number, bytes: number) => {
      got[index]! += bytes;
      for (const item of wanted[index]!) onBytes(item, bytes);
    };
    let files: ReturnType<typeof unpack> | undefined;
    const next = async () => {
      try {
        if (!files) {
          const get = bundle.base ? fetch : (fetchContent ?? fetch);
          const res = await get(folder(bundle.base ?? base) + bundle.url, { signal, cache: "no-store" });
          if (!res.ok || !res.body) return undefined;
          files = unpack(res.body, bundle.files, (i) => wanted[i]!.length > 0, count);
        }
        return (await files.next()).value ?? undefined;
      } catch {
        signal.throwIfAborted();
        return undefined;
      }
    };
    try {
      for (let file = await next(); file; file = await next()) {
        left.delete(file.index);
        keep(bundle.files[file.index]!.sha256, file.data);
        for (const item of wanted[file.index]!) await onItem(item, file.data);
        if (left.size) await roomToStore();
        signal.throwIfAborted();
      }
    } finally {
      await files?.return();
    }
    for (const index of left) {
      if (got[index]) count(index, -got[index]!);
      queue.unshift(...wanted[index]!.map((item) => ({ item })));
    }
  }

  async function worker(): Promise<void> {
    while (queue.length) {
      await roomToStore();
      signal.throwIfAborted();
      const unit = queue.shift();
      if (!unit) return;
      if ("item" in unit) await single(unit.item);
      else await several(unit);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
}
