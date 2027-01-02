import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { units } from "./bundles";
import { download, sha256Hex } from "./download";
import type { Bundle, Item } from "./plan";

const BASE = "http://content/";
const bytes = (text: string) => new TextEncoder().encode(text);

async function item(path: string, text: string, overrides: Partial<Item> = {}): Promise<Item> {
  const data = bytes(text);
  return {
    target: { kind: "file", path },
    stage: "files",
    sha256: await sha256Hex(data),
    size: data.length,
    url: `f/${path}`,
    cached: false,
    ...overrides,
  };
}
const bundleOf = (items: Item[], url = "bundles/1.bin", base?: string): Bundle => ({
  files: items.map(({ sha256, size }) => ({ sha256, size })),
  url,
  ...(base ? { base } : {}),
});

/** Serves `files` by URL in pieces of a few bytes, and runs a download of `items`. */
async function run(items: Item[], bundles: Bundle[], files: Record<string, Uint8Array>, signal?: AbortSignal) {
  const fetch = vi.fn(async (url: string) => {
    const data = files[url];
    if (!data) return new Response(null, { status: 404 });
    return new Response(
      new ReadableStream({
        start(c) {
          for (let at = 0; at < data.length; at += 7) c.enqueue(data.slice(at, at + 7));
          c.close();
        },
      }),
    );
  });
  vi.stubGlobal("fetch", fetch);
  const saved = new Map<string, Uint8Array>();
  const got = new Map<string, string>();
  const counted = new Map<Item, number>();
  await download(items, {
    base: BASE,
    bundles,
    store: {
      hashes: async () => new Set(saved.keys()),
      get: async (hash) => saved.get(hash),
      put: async (hash, data) => void saved.set(hash, data),
    },
    signal: signal ?? new AbortController().signal,
    onBytes: (i, n) => void counted.set(i, (counted.get(i) ?? 0) + n),
    onItem: (i, data) => void got.set(i.url, new TextDecoder().decode(data)),
  });
  return { asked: fetch.mock.calls.map(([url]) => url.replace(BASE, "")), saved, got, counted };
}

afterEach(() => vi.unstubAllGlobals());

describe("which downloads a join makes", () => {
  it("takes a bundle when half of its bytes are missing, and single files when fewer are", async () => {
    const [a, b, c] = [await item("a", "aaaa"), await item("b", "bbbb"), await item("c", "cc")];
    const bundle = bundleOf([a, b, c]);
    expect(units([a, b, c], [bundle])).toEqual([{ bundle, items: [[a], [b], [c]] }]);
    expect(units([{ ...a, cached: true }, b, c], [bundle])).toHaveLength(2);
    expect(units([{ ...a, cached: true }, { ...b, cached: true }, c], [bundle]).every((u) => "item" in u)).toBe(true);
  });

  it("keeps the plan's order, so the first stage starts first", async () => {
    const [engine, a, b] = [await item("engine", "e"), await item("a", "a"), await item("b", "b")];
    const bundle = bundleOf([b, a]);
    expect(units([engine, a, b], [bundle])).toEqual([{ item: engine }, { bundle, items: [[b], [a]] }]);
  });

  it("doesn't take a file of the page's own build from the content host's bundle", async () => {
    const own = await item("extras.pk3", "pack", { base: "http://site/build" });
    expect(units([own], [bundleOf([own])])).toEqual([{ item: own }]);
    expect(units([own], [bundleOf([own], "x", "http://site/build")])).toHaveLength(1);
  });
});

describe("a bundle's download", () => {
  it("brings the same checked files as one by one, in one request", async () => {
    const [a, b] = [await item("a", "first file"), await item("b", "the second")];
    const all = await run([a, b], [bundleOf([a, b])], {
      [`${BASE}bundles/1.bin`]: gzipSync("first filethe second"),
    });
    expect(all.asked).toEqual(["bundles/1.bin"]);
    expect([...all.got]).toEqual([
      ["f/a", "first file"],
      ["f/b", "the second"],
    ]);
    expect([...all.saved.keys()]).toEqual([a.sha256, b.sha256]);
    expect([...all.counted.values()]).toEqual([10, 10]);
  });

  it("gives a file to each place that needs it", async () => {
    const a = await item("a", "same");
    const again = { ...a, url: "f/again" };
    const all = await run([a, again], [bundleOf([a])], { [`${BASE}bundles/1.bin`]: gzipSync("same") });
    expect([...all.got.keys()]).toEqual(["f/a", "f/again"]);
  });

  const broken: [string, Uint8Array | undefined][] = [
    ["is missing", undefined],
    ["isn't compressed", bytes("first filethe second")],
    ["is cut short", gzipSync("first filethe second").subarray(0, 18)],
    ["holds other bytes", gzipSync("first fileTHE SECOND")],
    ["unpacks to far more than listed", gzipSync(Buffer.alloc(5_000_000))],
  ];
  it.each(broken)("makes up for one that %s with single files, and counts no byte twice", async (_, data) => {
    const [a, b] = [await item("a", "first file"), await item("b", "the second")];
    const all = await run([a, b], [bundleOf([a, b])], {
      ...(data ? { [`${BASE}bundles/1.bin`]: data } : {}),
      [`${BASE}f/a`]: bytes("first file"),
      [`${BASE}f/b`]: bytes("the second"),
    });
    expect(new Map(all.got)).toEqual(
      new Map([
        ["f/a", "first file"],
        ["f/b", "the second"],
      ]),
    );
    expect([...all.counted.values()]).toEqual([10, 10]);
  });

  it("fetches each file by itself in a browser that can't unpack", async () => {
    vi.stubGlobal("DecompressionStream", undefined);
    const a = await item("a", "first file");
    const all = await run([a], [bundleOf([a])], { [`${BASE}f/a`]: bytes("first file") });
    expect(all.asked).toEqual(["f/a"]);
  });

  it("stops when the player leaves, without trying the files one by one", async () => {
    const a = await item("a", "first file");
    const leave = new AbortController();
    leave.abort(new Error("left"));
    await expect(run([a], [bundleOf([a])], {}, leave.signal)).rejects.toThrow("left");
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });
});
