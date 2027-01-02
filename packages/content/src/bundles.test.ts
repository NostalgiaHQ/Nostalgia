import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { GameManifest } from "@nostalgia/protocol";
import { afterEach, beforeEach, expect, it } from "vitest";
import { bundleId, createBundleStore, groupFiles, withBundles } from "./bundles";
import type { ContentHost } from "./host";
import type { ContentReply } from "./http";

const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
const MB = 1024 * 1024;
const file = (path: string, size = 10) => ({ path, size, sha256: sha256(path) });

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "bundles-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const unpacked = (reply: ContentReply) => {
  if (reply.kind !== "file" && reply.kind !== "bytes") throw Error(`no bundle: ${reply.kind}`);
  return gunzipSync(reply.kind === "file" ? readFileSync(reply.file) : reply.data).toString();
};

/** A host of these files, by game path; they can be changed afterwards. */
function hostOf(files: Record<string, string>): ContentHost<GameManifest> {
  const disk = (path: string) => join(root, "game", path.replaceAll("/", "_"));
  mkdirSync(join(root, "game"), { recursive: true });
  for (const [path, data] of Object.entries(files)) writeFileSync(disk(path), data);
  const entries = Object.entries(files).map(([path, data]) => ({ path, size: data.length, sha256: sha256(data) }));
  return {
    manifest: (map) => ({ version: 1, map, files: entries, custom: [] }),
    engineFile: () => undefined,
    gameFile: disk,
    serverFile: () => undefined,
    trimmedWad: () => undefined,
  };
}

it("puts small files together up to a few MB, and large ones alone", () => {
  const large = file("cstrike/maps/de_dust2.bsp", 2 * MB);
  const small = Array.from({ length: 10 }, (_, i) => file(`cstrike/models/${i}.mdl`, 0.9 * MB));
  const bundles = groupFiles({ files: [...small, large], custom: [] }, new Set());
  expect(bundles.map((b) => b.files.length).sort()).toEqual([1, 2, 4, 4]);
  expect(bundles.flatMap((b) => b.files).sort()).toEqual([...small, large].map((f) => f.sha256).sort());
});

it("gives every map the same bundles of the files they share", () => {
  const shared = [file("cstrike/sound/b.wav"), file("cstrike/sound/a.wav")];
  const names = new Set(shared.map((f) => f.path));
  const of = (map: string) => groupFiles({ files: [...shared, file(`cstrike/maps/${map}.bsp`)], custom: [] }, names);
  expect(of("de_dust2")[0]).toEqual(of("de_aztec")[0]);
  expect(of("de_dust2")[1]).not.toEqual(of("de_aztec")[1]);
});

it("lists a file once, and leaves out empty ones, which there is nothing to unpack of", () => {
  const a = file("cstrike/a.wav");
  const files = [a, { ...a, path: "cstrike/b.wav" }, file("cstrike/empty.txt", 0)];
  expect(groupFiles({ files, custom: [a] }, new Set())).toEqual([{ id: bundleId([a.sha256]), files: [a.sha256] }]);
});

it("names bundles in the manifest, and answers each with its files one after another", async () => {
  const host = withBundles(hostOf({ "cstrike/b.wav": "second", "cstrike/a.wav": "first " }), join(root, "kept"), []);
  const [bundle] = GameManifest.parse(host.manifest("de_dust2")).bundles!;
  expect(unpacked(await host.bundle(bundle!.id))).toBe("first second");
  expect(readdirSync(join(root, "kept"))).toEqual([`${bundle!.id}.bin`]);
  expect((await host.bundle("0".repeat(64))).kind).toBe("missing");
});

it("says nothing of bundles without a folder to keep them in", () => {
  expect(withBundles(hostOf({ "cstrike/a.wav": "a" }), undefined, []).manifest("de_dust2")).not.toHaveProperty(
    "bundles",
  );
});

it("makes a bundle once for players who ask at the same time", async () => {
  const store = createBundleStore(join(root, "kept"));
  let reads = 0;
  const read = async () => (reads++, Buffer.from("x"));
  const ask = () => store.open("a", { files: [{ sha256: sha256("x"), read }] });
  await Promise.all([ask(), ask(), ask()]);
  await ask();
  expect(reads).toBe(1);
});

it("keeps no bundle of a file that changed since the list was made", async () => {
  const host = withBundles(hostOf({ "cstrike/a.wav": "old" }), join(root, "kept"), []);
  const id = host.manifest("de_dust2")!.bundles![0]!.id;
  writeFileSync(join(root, "game", "cstrike_a.wav"), "new");
  expect((await host.bundle(id)).kind).toBe("missing");
  expect(existsSync(join(root, "kept"))).toBe(false);
});

it("still answers when the folder can't be written", async () => {
  writeFileSync(join(root, "kept"), "a file where the folder should be");
  const host = withBundles(hostOf({ "cstrike/a.wav": "bytes" }), join(root, "kept"), []);
  const reply = await host.bundle(host.manifest("de_dust2")!.bundles![0]!.id);
  expect(reply.kind).toBe("bytes");
  expect(unpacked(reply)).toBe("bytes");
});

it("drops the bundles used longest ago once the folder is full", async () => {
  const folder = join(root, "kept");
  const store = createBundleStore(folder, 60);
  const open = (id: string) => store.open(id, { files: [{ sha256: sha256(id), read: async () => Buffer.from(id) }] });
  await open("a");
  await open("b");
  utimesSync(join(folder, "a.bin"), 1, 1);
  utimesSync(join(folder, "b.bin"), 2, 2);
  await open("a");
  await open("c");
  expect(readdirSync(folder).sort()).toEqual(["a.bin", "c.bin"]);
});
