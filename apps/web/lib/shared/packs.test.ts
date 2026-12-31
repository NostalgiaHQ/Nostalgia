import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { describe, expect, it } from "vitest";
import { folderOf, listPacks, loadPacks, openPackStore, type Pack, type PackProgress, type PackStore } from "./packs";

/** The tag of a pack of `size` bytes, as `server` below sends it. */
const tagOf = (size: number) => bytesToHex(sha256(new Uint8Array(size).fill(1)));
const PAK0: Pack = { name: "pak0.pk3", size: 6, tag: tagOf(6) };
const CODE: Pack = { name: "zz-nostalgia.pk3", size: 3, tag: tagOf(3) };
const LIST = { base: "demoq3", packs: [PAK0, CODE] };
const signal = () => new AbortController().signal;

/** A store in memory, as the device's own. */
function memory(...kept: Pack[]) {
  const packs = new Map(kept.map((pack) => [pack.name + pack.tag, new Uint8Array(pack.size).fill(7)]));
  const store: PackStore = {
    has: async (_base, pack) => packs.has(pack.name + pack.tag),
    get: async (_base, pack) => packs.get(pack.name + pack.tag),
    put: async (_base, pack, data) => void packs.set(pack.name + pack.tag, data),
    keep: async () => false,
    remove: async () => {},
  };
  return { store, packs };
}

/** A server that sends each pack in chunks of `chunk` bytes. */
function server(sizes: Record<string, number>, chunk = 2) {
  const asked: string[] = [];
  const fetch = async (url: string) => {
    asked.push(url);
    let left = sizes[url] ?? -1;
    if (left < 0) return new Response("no", { status: 404 });
    return new Response(
      new ReadableStream<Uint8Array>({
        pull(controller) {
          if (left <= 0) return controller.close();
          controller.enqueue(new Uint8Array(Math.min(chunk, left)).fill(1));
          left -= chunk;
        },
      }),
    );
  };
  return { asked, fetch };
}
const PAK0_URL = `files/pak0.pk3?v=${PAK0.tag}`;
const CODE_URL = `files/zz-nostalgia.pk3?v=${CODE.tag}`;
const WHOLE = { [PAK0_URL]: 6, [CODE_URL]: 3 };

async function load(store: PackStore, fetch: (url: string) => Promise<Response>) {
  const installed: [string, number][] = [];
  const seen: PackProgress[] = [];
  await loadPacks(LIST, (pack, data) => void installed.push([pack.name, data.length]), {
    fetch,
    store,
    signal: signal(),
    progress: (progress) => void seen.push(progress),
  });
  return { installed, seen };
}

describe("a game's packs", () => {
  it("download once, are kept, and count up to the whole", async () => {
    const { store, packs } = memory();
    const { asked, fetch } = server(WHOLE);
    const { installed, seen } = await load(store, fetch);
    expect(installed).toEqual([
      ["pak0.pk3", 6],
      ["zz-nostalgia.pk3", 3],
    ]);
    expect(seen[0]).toEqual({ received: 0, total: 9, download: 9, name: "pak0.pk3" });
    expect(seen.at(-1)).toEqual({ received: 9, total: 9, download: 9, name: null });
    expect(packs.size).toBe(2);
    const again = await load(store, fetch);
    expect(asked).toHaveLength(2);
    expect(again.seen.at(-1)).toEqual({ received: 9, total: 9, download: 0, name: null });
  });

  it("download when the device lost one between looking and reading", async () => {
    const { store } = memory(PAK0, CODE);
    const { fetch } = server(WHOLE);
    const { installed, seen } = await load({ ...store, get: async () => undefined }, fetch);
    expect(installed).toHaveLength(2);
    expect(seen.at(-1)?.download).toBe(9);
  });

  it.each([
    ["cut short", { ...WHOLE, [PAK0_URL]: 4 }, /ended early/],
    ["longer than listed", { ...WHOLE, [PAK0_URL]: 8 }, /larger/],
    ["gone", { [CODE_URL]: 3 }, /answered 404/],
  ])("fail when one is %s, and aren't kept", async (_what, sizes, why) => {
    const { store, packs } = memory();
    await expect(load(store, server(sizes).fetch)).rejects.toThrow(why);
    expect(packs.size).toBe(0);
  });
});

it("a pack the player brings is never asked of the server", async () => {
  const { asked, fetch } = server(WHOLE);
  const list = { ...LIST, packs: [CODE, { ...PAK0, own: true }] };
  const deps = { fetch, signal: signal(), progress: () => {} };
  await expect(loadPacks(list, () => {}, { ...deps, store: memory().store })).rejects.toThrow(/own copy of pak0\.pk3/);
  expect(asked, "nothing downloads for a game that can't start").toEqual([]);
  const installed: string[] = [];
  await loadPacks(list, ({ name }) => void installed.push(name), { ...deps, store: memory(PAK0).store });
  expect(installed).toEqual([CODE.name, PAK0.name]);
  expect(asked).toEqual([CODE_URL]);
});

it("a pack that isn't the one listed is refused, and never kept for another server", async () => {
  const { store, packs } = memory();
  const { fetch } = server({ [PAK0_URL]: 6 });
  const other = { ...LIST, packs: [{ ...PAK0, tag: tagOf(5) }] };
  const deps = { store, signal: signal(), progress: () => {} };
  await expect(loadPacks(other, () => {}, { ...deps, fetch: async () => fetch(PAK0_URL) })).rejects.toThrow(
    /isn't the file the server listed/,
  );
  expect(packs.size).toBe(0);
});

describe("a pack in parts", () => {
  /** A server that answers with up to four of the pack's bytes from `at` on, or as `answer` says. */
  function partServer(answer = (at: number) => PAK0.size - at) {
    const asked: string[] = [];
    const fetch = async (url: string) => {
      asked.push(url);
      const at = Number(new URL(url, "http://host").searchParams.get("at"));
      return new Response(new Uint8Array(Math.min(4, answer(at))).fill(1));
    };
    return { asked, fetch };
  }
  const get = (fetch: (url: string) => Promise<Response>, store = memory().store) =>
    loadPacks({ ...LIST, packs: [PAK0] }, () => {}, {
      fetch,
      store,
      signal: signal(),
      progress: () => {},
      parts: true,
    });

  it("is asked for from where the last part ended, until it is whole", async () => {
    const { asked, fetch } = partServer();
    const { store, packs } = memory();
    await get(fetch, store);
    expect(asked).toEqual([`${PAK0_URL}&at=0`, `${PAK0_URL}&at=4`]);
    expect([...packs.values()].map((data) => data.length)).toEqual([6]);
  });

  it("fails when the server has no more of it, rather than asking for ever", async () => {
    const { asked, fetch } = partServer((at) => (at ? 0 : 4));
    await expect(get(fetch)).rejects.toThrow(/ended early/);
    expect(asked).toHaveLength(2);
  });
});

it("a pack is kept in the folder it belongs in, the list's own or another", async () => {
  const { fetch } = server(WHOLE);
  const kept: string[] = [];
  const { store } = memory();
  const noting: PackStore = {
    ...store,
    put: async (folder, pack) => void kept.push(`${folder}/${pack.name}`),
  };
  const list = { base: "etmain", packs: [PAK0, { ...CODE, folder: "legacy" }] };
  const installed: string[] = [];
  await loadPacks(list, (pack) => void installed.push(`${folderOf(list, pack)}/${pack.name}`), {
    fetch,
    store: noting,
    signal: signal(),
    progress: () => {},
  });
  expect(kept).toEqual(["etmain/pak0.pk3", "legacy/zz-nostalgia.pk3"]);
  expect(installed).toEqual(kept);
});

describe("the server's list", () => {
  const answer =
    (body: unknown, status = 200) =>
    async () =>
      Response.json(body, { status });
  it("is read, and refused when a pack's name could leave the folder", async () => {
    expect(await listPacks(answer(LIST), signal())).toEqual(LIST);
    for (const name of ["../pak0.pk3", ".pk3", "q3config.cfg", "a\\b.pk3"])
      await expect(listPacks(answer({ ...LIST, packs: [{ ...PAK0, name }] }), signal())).rejects.toThrow(/game files/);
    await expect(listPacks(answer({ ...LIST, packs: [{ ...PAK0, tag: "6-a" }] }), signal())).rejects.toThrow();
    await expect(listPacks(answer({ ...LIST, base: "../x" }), signal())).rejects.toThrow();
    const strayed = { ...LIST, packs: [{ ...PAK0, folder: "../x" }] };
    await expect(listPacks(answer(strayed), signal())).rejects.toThrow();
    await expect(listPacks(answer({ error: "none" }, 503), signal())).rejects.toThrow();
  });
});

describe("the device's own copies", () => {
  /** As much of the browser's Cache as the store uses. */
  function cacheStorage() {
    const kept = new Map<string, Response>();
    const path = (key: RequestInfo | URL) => (typeof key === "string" ? key : new URL((key as Request).url).pathname);
    const cache = {
      match: async (key: string) => kept.get(key)?.clone(),
      put: async (key: string, answer: Response) => void kept.set(key, answer),
      delete: async (key: string) => kept.delete(key),
      keys: async (key: string) => [...kept.keys()].filter((one) => one.split("?")[0] === path(key)),
    };
    return { kept, storage: { open: async () => cache as unknown as Cache } };
  }

  it("replace an older copy of the same pack and leave the others", async () => {
    const { kept, storage } = cacheStorage();
    const store = await openPackStore(storage, "quake3");
    await store.put("demoq3", PAK0, new Uint8Array(6));
    await store.put("demoq3", CODE, new Uint8Array(3));
    await store.put("demoq3", { ...CODE, tag: tagOf(4) }, new Uint8Array(3));
    expect(kept.size).toBe(2);
    expect(await store.has("demoq3", CODE)).toBe(false);
    expect((await store.get("demoq3", PAK0))?.length).toBe(6);
    expect(await store.has("baseq3", PAK0)).toBe(false);
  });

  it("include the player's own, which no server's pack of the same name replaces", async () => {
    const { kept, storage } = cacheStorage();
    const store = await openPackStore(storage, "quake3");
    let read = 0;
    expect(await store.keep("baseq3", PAK0, new Blob([new Uint8Array(6)]), (bytes) => (read += bytes))).toBe(true);
    expect(kept.size).toBe(1);
    expect((await store.get("baseq3", PAK0))?.length).toBe(6);
    expect(read).toBe(6);
    const other = { ...PAK0, tag: tagOf(5) };
    await store.put("baseq3", other, new Uint8Array(6));
    expect(await store.has("baseq3", PAK0)).toBe(true);
    await store.put("baseq3", { ...PAK0, tag: tagOf(4) }, new Uint8Array(6));
    expect(await store.has("baseq3", other), "only the player's own stays").toBe(false);
    await store.remove("baseq3", PAK0);
    expect(await store.has("baseq3", PAK0)).toBe(false);
  });

  it("are kept under the site a page of another scheme names, which the browser's cache asks for", async () => {
    const { kept, storage } = cacheStorage();
    const store = await openPackStore(storage, "quake3", "https://packs.test");
    await store.put("demoq3", CODE, new Uint8Array(3));
    await store.put("demoq3", { ...CODE, tag: tagOf(4) }, new Uint8Array(3));
    expect([...kept.keys()]).toEqual([`https://packs.test/__nostalgia-quake3/demoq3/${CODE.name}?${tagOf(4)}`]);
    expect(await store.has("demoq3", { ...CODE, tag: tagOf(4) })).toBe(true);
  });

  it("of one game are apart from another's", async () => {
    const opened: string[] = [];
    const { kept, storage } = cacheStorage();
    const naming = { open: (name: string) => (opened.push(name), storage.open()) };
    await (await openPackStore(naming, "quake3")).put("baseq3", PAK0, new Uint8Array(6));
    await (await openPackStore(naming, "et")).put("etmain", PAK0, new Uint8Array(6));
    expect(opened).toEqual(["nostalgia-quake3-v1", "nostalgia-et-v1"]);
    expect([...kept.keys()]).toEqual([
      `/__nostalgia-quake3/baseq3/pak0.pk3?${PAK0.tag}`,
      `/__nostalgia-et/etmain/pak0.pk3?${PAK0.tag}`,
    ]);
  });

  it("are only a loss of time where the browser keeps nothing", async () => {
    const store = await openPackStore(undefined, "quake3");
    await store.put("demoq3", PAK0, new Uint8Array(6));
    expect(await store.has("demoq3", PAK0)).toBe(false);
  });
});
