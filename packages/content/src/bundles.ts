// Bundles: a manifest's files as compressed downloads, the small ones together (packages/protocol ContentBundle). A
// bundle is made when the first player asks for it and kept in a folder, which every server of this computer can share,
// since a bundle is named by the files in it. Node only.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { ContentBundle, ContentFile, ContentManifest, GameManifest } from "@nostalgia/protocol";
import type { ContentHost } from "./host";
import type { ContentReply } from "./http";

/** Files are put together up to about this much, before compression: what a slow connection loads in a few seconds. */
const TOGETHER_BYTES = 4 * 1024 * 1024;
/** A file this large is a bundle of its own. */
const ALONE_BYTES = 1024 * 1024;
/** The folder keeps the bundles used last, up to this much: a game's shared files and those of some thirty maps. */
const KEPT_BYTES = 256 * 1024 * 1024;
/** Bundles made at once. Compression has Node's few file threads to itself otherwise. */
const MAKERS = 2;
/** The bundles of this many manifests can be asked for. */
const KNOWN_MANIFESTS = 64;

const sha256 = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

/** A bundle's name: the files in it, in order. */
export const bundleId = (files: readonly string[]): string => sha256(files.join("\n"));

/**
 * The bundle of `files`' bytes, as browsers unpack it (apps/web content/bundles.ts). Level 6 takes half as long again and
 * makes game files no smaller.
 */
export const packBundle = (files: readonly Uint8Array[]): Promise<Uint8Array> =>
  promisify(gzip)(Buffer.concat(files), { level: 4 });

/**
 * Groups files that come and go together, in an order that stays the same: those in `shared` (the files any match
 * opens) come with every map, so their bundles are the same for each.
 */
export function groupFiles(
  manifest: Pick<GameManifest, "files" | "custom"> & Partial<Pick<ContentManifest, "engine">>,
  shared: ReadonlySet<string>,
): ContentBundle[] {
  const bundles: ContentBundle[] = [];
  const listed = new Set<string>();
  const add = (files: string[]) => files.length && bundles.push({ id: bundleId(files), files });
  const group = (files: readonly Omit<ContentFile, "path">[]) => {
    let together: string[] = [];
    let bytes = 0;
    for (const { sha256: hash, size } of files) {
      if (!size || listed.has(hash)) continue;
      listed.add(hash);
      if (size >= ALONE_BYTES) {
        add([hash]);
        continue;
      }
      if (bytes + size > TOGETHER_BYTES) {
        add(together);
        together = [];
        bytes = 0;
      }
      together.push(hash);
      bytes += size;
    }
    add(together);
  };
  const byPath = manifest.files.toSorted((a, b) => (a.path < b.path ? -1 : 1));
  const isShared = (file: ContentFile) => shared.has(file.path.toLowerCase());
  for (const module of Object.values(manifest.engine ?? {})) group([module]);
  group(byPath.filter(isShared));
  group(byPath.filter((file) => !isShared(file)));
  group(manifest.custom);
  return bundles;
}

type Recipe = { files: readonly { sha256: string; read: () => Promise<Uint8Array | undefined> }[] };

/** The folder of made bundles: `open` answers with the bundle `id` names, made from `recipe` the first time. */
export function createBundleStore(folder: string, keptBytes = KEPT_BYTES) {
  const making = new Map<string, Promise<ContentReply>>();
  const waiting: (() => void)[] = [];
  let free = MAKERS;

  async function tidy(): Promise<void> {
    const files = await Promise.all(
      (await readdir(folder)).map(async (name) => {
        const file = join(folder, name);
        const { size, mtimeMs } = await stat(file);
        return { file, size, mtimeMs };
      }),
    );
    let bytes = files.reduce((sum, { size }) => sum + size, 0);
    for (const { file, size } of files.toSorted((a, b) => a.mtimeMs - b.mtimeMs)) {
      if (bytes <= keptBytes) break;
      await rm(file, { force: true });
      bytes -= size;
    }
  }

  async function make(file: string, { files }: Recipe): Promise<ContentReply> {
    if (free) free--;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      const parts: Uint8Array[] = [];
      for (const { sha256: hash, read } of files) {
        const data = await read();
        // A file changed since the manifest was made would be kept under the old one's name.
        if (!data || sha256(data) !== hash) return { kind: "missing" };
        parts.push(data);
      }
      const data = await packBundle(parts);
      const part = `${file}.${randomUUID()}.part`;
      try {
        await mkdir(folder, { recursive: true });
        await writeFile(part, data);
        await rename(part, file);
      } catch {
        // A full disk, or a folder that can't be written: this player gets the bundle all the same.
        await rm(part, { force: true }).catch(() => {});
        return { kind: "bytes", data };
      }
      await tidy().catch(() => {});
      return { kind: "file", file };
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free++;
    }
  }

  return {
    async open(id: string, recipe: Recipe): Promise<ContentReply> {
      const file = join(folder, `${id}.bin`);
      const now = new Date();
      // Its time says when it was last used.
      const kept = await utimes(file, now, now).then(
        () => true,
        () => false,
      );
      if (kept) return { kind: "file", file };
      let made = making.get(id);
      if (!made) {
        made = make(file, recipe).finally(() => making.delete(id));
        making.set(id, made);
      }
      return made;
    },
  };
}

/**
 * `host` with bundles named in its manifests and answered by `bundle`, kept in `folder`. `shared` are the game paths
 * every map's manifest has. Without a folder, nothing changes: its players take each file by itself.
 */
export function withBundles<M extends GameManifest>(
  host: ContentHost<M>,
  folder: string | undefined,
  shared: readonly string[],
): ContentHost<M> & { bundle(id: string): Promise<ContentReply> } {
  if (!folder) return { ...host, bundle: async () => ({ kind: "missing" }) };
  const store = createBundleStore(folder);
  const common = new Set(shared.map((path) => path.toLowerCase()));
  /** What each bundle is made of, by manifest, the newest last. */
  const known = new Map<string, Map<string, Recipe>>();

  const onDisk = (find: () => string | undefined) => async () => {
    const file = find();
    return file ? readFile(file).catch(() => undefined) : undefined;
  };

  function recipes(manifest: M & Partial<Pick<ContentManifest, "engine">>, bundles: ContentBundle[]) {
    const read = new Map<string, () => Promise<Uint8Array | undefined>>();
    for (const [name, module] of Object.entries(manifest.engine ?? {}))
      read.set(
        module.sha256,
        onDisk(() => host.engineFile(name)),
      );
    for (const { path, sha256: hash } of manifest.files)
      read.set(hash, async () => host.trimmedWad(hash) ?? onDisk(() => host.gameFile(path))());
    for (const { path, sha256: hash } of manifest.custom)
      if (!read.has(hash))
        read.set(
          hash,
          onDisk(() => host.serverFile(path)),
        );
    return new Map(
      bundles.map(({ id, files }) => [id, { files: files.map((hash) => ({ sha256: hash, read: read.get(hash)! })) }]),
    );
  }

  return {
    ...host,
    manifest(map) {
      const manifest = host.manifest(map);
      if (!manifest) return undefined;
      const bundles = groupFiles(manifest, common);
      known.delete(manifest.map);
      known.set(manifest.map, recipes(manifest, bundles));
      for (const oldest of known.keys()) {
        if (known.size <= KNOWN_MANIFESTS) break;
        known.delete(oldest);
      }
      return { ...manifest, bundles };
    },
    async bundle(id) {
      for (const made of known.values()) {
        const recipe = made.get(id);
        if (recipe) return store.open(id, recipe);
      }
      return { kind: "missing" };
    },
  };
}
