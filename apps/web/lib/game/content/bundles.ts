// Bundles: many of a server's files as one compressed download (packages/protocol ContentBundle). Which ones a join
// takes, and unpacking one as it arrives.
import { IntegrityError, sha256Hex } from "./hash";
import type { Bundle, Item } from "./plan";

/** A download: a file by itself, or a bundle with the items each of its files is for (none for one not needed). */
export type Unit = { item: Item } | { bundle: Bundle; items: Item[][] };

const itemsOf = (unit: Unit): Item[] => ("item" in unit ? [unit.item] : unit.items.flat());

/** Browsers without it fetch each file by itself. */
export const canUnpack = (): boolean => typeof DecompressionStream === "function";

/**
 * The downloads that bring `items`. A bundle is taken when at least half of its bytes are missing here; compressed, it
 * is then about as large as the missing files at worst. The rest come one by one.
 */
export function units(items: readonly Item[], bundles: readonly Bundle[]): Unit[] {
  const missing = new Map<string, Item[]>();
  for (const item of items) {
    if (item.cached) continue;
    const same = missing.get(item.sha256);
    if (same) same.push(item);
    else missing.set(item.sha256, [item]);
  }
  const taken: Extract<Unit, { bundle: Bundle }>[] = [];
  const bundled = new Set<Item>();
  for (const bundle of bundles) {
    // An item of the page's own build comes from that build's bundles, and the content host's from the host's.
    const wanted = bundle.files.map(({ sha256 }) =>
      (missing.get(sha256) ?? []).filter((item) => item.base === bundle.base && !bundled.has(item)),
    );
    const sum = (sizes: number[]) => sizes.reduce((a, b) => a + b, 0);
    const needed = sum(bundle.files.map(({ size }, i) => (wanted[i]!.length ? size : 0)));
    if (!needed || needed * 2 < sum(bundle.files.map(({ size }) => size))) continue;
    for (const item of wanted.flat()) bundled.add(item);
    taken.push({ bundle, items: wanted });
  }
  if (!taken.length) return items.map((item) => ({ item }));
  // The plan's order holds: a bundle goes where the first of its files was.
  const place = new Map(items.map((item, i) => [item, i]));
  const first = (unit: Unit) => Math.min(...itemsOf(unit).map((item) => place.get(item)!));
  return [...items.filter((item) => !bundled.has(item)).map((item) => ({ item })), ...taken].sort(
    (a, b) => first(a) - first(b),
  );
}

/**
 * The files of a bundle, one after another as they arrive: each one's place in `files` and its checked bytes, only for
 * those `wanted`. Never unpacks past the sizes the file list gave, so a small download can't fill the memory.
 */
export async function* unpack(
  body: ReadableStream<Uint8Array>,
  files: Bundle["files"],
  wanted: (index: number) => boolean,
  onBytes: (index: number, bytes: number) => void,
): AsyncGenerator<{ index: number; data: Uint8Array }, void> {
  const reader = body
    .pipeThrough(new DecompressionStream("gzip") as ReadableWritablePair<Uint8Array, Uint8Array>)
    .getReader();
  let rest: Uint8Array = new Uint8Array();
  const more = async (): Promise<boolean> => {
    while (!rest.length) {
      const { done, value } = await reader.read();
      if (done) return false;
      rest = value;
    }
    return true;
  };
  try {
    for (const [index, { size, sha256 }] of files.entries()) {
      const keep = wanted(index);
      const data = new Uint8Array(keep ? size : 0);
      for (let at = 0; at < size;) {
        if (!(await more())) throw new IntegrityError("A bundle of game files is incomplete");
        const part = rest.subarray(0, size - at);
        rest = rest.subarray(part.length);
        if (keep) {
          data.set(part, at);
          onBytes(index, part.length);
        }
        at += part.length;
      }
      if (!keep) continue;
      if ((await sha256Hex(data)) !== sha256) throw new IntegrityError("A file of a bundle doesn't match its checksum");
      yield { index, data };
    }
    if (await more()) throw new IntegrityError("A bundle of game files is larger than expected");
  } finally {
    // Not awaited: what is left of the download may take a while to go by.
    reader.cancel().catch(() => {});
  }
}
