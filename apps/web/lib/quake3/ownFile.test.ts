import { DEMO_PACK, MAIN_PACK_CHANGED } from "@nostalgia/protocol/quake3Files";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { describe, expect, it } from "vitest";
import { type AddProgress, openOwnFile, ownFileFor } from "./ownFile";
import { openPackStore, type Pack } from "../shared/packs";

const DATA = new Uint8Array(200_000).fill(3);
const PACK: Pack = { name: "pak0.pk3", size: DATA.length, tag: bytesToHex(sha256(DATA)), own: true };
const LIST = { base: "baseq3", packs: [PACK, { ...PACK, name: "pak1.pk3", own: undefined }] };
const signal = () => new AbortController().signal;
const nothing = () => openPackStore(undefined, "quake3");

describe("the player's own file", () => {
  it("is asked for only by a server that doesn't send the full game's main pack", async () => {
    const store = await nothing();
    expect(await openOwnFile({ ...LIST, packs: [{ ...PACK, own: false }] }, store)).toBeNull();
    expect(await openOwnFile({ ...LIST, packs: [{ ...PACK, name: "passwords.pk3" }] }, store)).toBeNull();
    expect(await openOwnFile(LIST, store)).toMatchObject({ name: "pak0.pk3", size: DATA.length, here: false });
  });

  it("is read twice, to check it and to keep it, and is then here", async () => {
    const kept: string[] = [];
    const store = await nothing();
    const own = await openOwnFile(LIST, {
      ...store,
      keep: async (base, pack, file, arrived) => {
        arrived(file.size);
        kept.push(`${base}/${pack.name}`);
        return true;
      },
    });
    const seen: AddProgress[] = [];
    expect(await own!.add(new Blob([DATA]), (at) => void seen.push(at), signal())).toEqual({
      kind: "added",
      kept: true,
    });
    expect(kept).toEqual(["baseq3/pak0.pk3"]);
    expect(seen.findLast(({ step }) => step === "checking")?.bytes).toBe(DATA.length);
    expect(seen.at(-1)).toEqual({ step: "keeping", bytes: DATA.length });
  });

  it("plays while the page is open where the browser can't keep it, until it is removed", async () => {
    const store = await nothing();
    const own = await openOwnFile(LIST, store);
    expect(await own!.add(new Blob([DATA]), () => {}, signal())).toEqual({ kind: "added", kept: false });
    expect((await store.get("baseq3", PACK))?.length).toBe(DATA.length);
    expect((await openOwnFile(LIST, store))?.here).toBe(true);
    await own!.remove();
    expect(await store.has("baseq3", PACK)).toBe(false);
  });

  it("is refused when it is another file, before it is read where its size says so", async () => {
    const store = await nothing();
    const own = await openOwnFile(LIST, store);
    const unread = { size: DEMO_PACK.size, stream: () => expect.fail("it was read") } as unknown as Blob;
    expect(await own!.add(unread, () => {}, signal())).toMatchObject({ kind: "wrong", problem: /demo/ });
    const changed = DATA.slice();
    changed[5] = 9;
    expect(await own!.add(new Blob([changed]), () => {}, signal())).toEqual({
      kind: "wrong",
      problem: MAIN_PACK_CHANGED,
    });
    expect(await store.has("baseq3", PACK)).toBe(false);
  });

  it("isn't kept once the player cancels", async () => {
    const store = await nothing();
    const own = await openOwnFile(LIST, store);
    const stop = new AbortController();
    await expect(own!.add(new Blob([DATA]), () => stop.abort(), stop.signal)).rejects.toThrow();
    expect(await store.has("baseq3", PACK)).toBe(false);
  });
});

it("a server that can't list its files leaves it to the join to say why", async () => {
  const fail = () => Promise.reject(Error("down"));
  expect(await ownFileFor({ ownFiles: true }, fail, nothing())).toBeNull();
  expect(await ownFileFor({ ownFiles: false }, () => expect.fail("it was asked"), nothing())).toBeNull();
  expect((await ownFileFor({ ownFiles: true }, async () => LIST, nothing()))?.name).toBe("pak0.pk3");
});
