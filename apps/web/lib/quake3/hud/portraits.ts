// The players' faces: the game's own pictures of them, read from the packs the engine has. A pack is a zip of up to
// 479 MB, so only its list of files and the picture asked for are read. The pictures are TGA files, which no browser
// shows, so they are decoded here. Pure but for the reads.

/** Reads part of a pack. */
export type PackFile = { size: number; read(at: number, length: number): Uint8Array<ArrayBuffer> };
export type Picture = { width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer> };

type Entry = { at: number; packed: number; size: number; deflated: boolean };
const END = 0x06054b50;
const CENTRAL = 0x02014b50;
/** The end of a zip: its last record, and the longest note that may come after it. */
const TAIL = 22 + 65535;
/** The largest picture read, far above the game's own 16 KB. */
const MAX_PICTURE = 1 << 20;

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** The files in a pack by their names in small letters. A file that isn't a zip has none. */
export function listPack(pack: PackFile): Map<string, Entry> {
  const files = new Map<string, Entry>();
  const from = Math.max(0, pack.size - TAIL);
  const tail = view(pack.read(from, pack.size - from));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END) end--;
  if (end < 0) return files;
  const bytes = pack.read(tail.getUint32(end + 16, true), tail.getUint32(end + 12, true));
  const list = view(bytes);
  const text = new TextDecoder("latin1");
  for (let at = 0; at + 46 <= list.byteLength && list.getUint32(at, true) === CENTRAL;) {
    const [name, extra, note] = [28, 30, 32].map((field) => list.getUint16(at + field, true)) as [
      number,
      number,
      number,
    ];
    files.set(text.decode(bytes.subarray(at + 46, at + 46 + name)).toLowerCase(), {
      deflated: list.getUint16(at + 10, true) === 8,
      packed: list.getUint32(at + 20, true),
      size: list.getUint32(at + 24, true),
      at: list.getUint32(at + 42, true),
    });
    at += 46 + name + extra + note;
  }
  return files;
}

async function unpack(pack: PackFile, { at, packed, size, deflated }: Entry): Promise<Uint8Array | null> {
  if (size > MAX_PICTURE || packed > MAX_PICTURE) return null;
  // The name and the extra part before the data may differ in length from the list's.
  const head = view(pack.read(at, 30));
  const data = pack.read(at + 30 + head.getUint16(26, true) + head.getUint16(28, true), packed);
  if (!deflated) return data;
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A TGA picture of 24 or 32 bits a pixel, plain or run-length packed; null for any other. */
export function readTga(bytes: Uint8Array): Picture | null {
  if (bytes.length < 18) return null;
  const head = view(bytes);
  const kind = bytes[2]!;
  const width = head.getUint16(12, true);
  const height = head.getUint16(14, true);
  const depth = bytes[16]! / 8;
  if ((kind !== 2 && kind !== 10) || (depth !== 3 && depth !== 4) || !width || !height) return null;
  if (width > 1024 || height > 1024) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const topDown = (bytes[17]! & 0x20) !== 0;
  let from = 18 + bytes[0]!;
  let left = 0;
  let same = false;
  for (let i = 0; i < width * height; i++) {
    if (kind === 10 && left === 0) {
      const packet = bytes[from++] ?? 0;
      same = packet >= 128;
      left = (packet & 127) + 1;
    }
    const row = Math.floor(i / width);
    const to = ((topDown ? row : height - 1 - row) * width + (i % width)) * 4;
    pixels[to] = bytes[from + 2] ?? 0;
    pixels[to + 1] = bytes[from + 1] ?? 0;
    pixels[to + 2] = bytes[from] ?? 0;
    pixels[to + 3] = depth === 4 ? (bytes[from + 3] ?? 0) : 255;
    if (kind === 10) left--;
    if (kind === 2 || !same || left === 0) from += depth;
  }
  return { width, height, pixels };
}

/** Where the game keeps a head's picture ("sarge/krusade"), or null for a name that could be no folder of its. */
export function portraitPath(head: string): string | null {
  const found = /^([a-z0-9_-]+)(?:\/([a-z0-9_-]+))?$/.exec(head);
  return found && `models/players/${found[1]}/icon_${found[2] ?? "default"}.tga`;
}

export type Portraits = (head: string) => Promise<string | null>;

/**
 * The pictures of heads, as addresses `show` makes of them, each made once. The engine reads a later pack's files
 * before an earlier one's, so this does too. A head without a picture has none.
 */
export function openPortraits(
  packs: readonly PackFile[],
  show: (picture: Picture) => Promise<string | null>,
): Portraits {
  let lists: { pack: PackFile; files: Map<string, Entry> }[] | undefined;
  const made = new Map<string, Promise<string | null>>();
  const make = async (head: string) => {
    const path = portraitPath(head);
    if (!path) return null;
    lists ??= packs.map((pack) => ({ pack, files: listPack(pack) })).toReversed();
    for (const { pack, files } of lists) {
      const entry = files.get(path);
      const bytes = entry && (await unpack(pack, entry));
      const picture = bytes && readTga(bytes);
      if (picture) return show(picture);
    }
    return null;
  };
  return (head) => {
    const known = made.get(head);
    if (known) return known;
    const next = make(head).catch(() => null);
    made.set(head, next);
    return next;
  };
}

/** A picture as an address for an <img>. */
export async function pictureUrl({ width, height, pixels }: Picture): Promise<string | null> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d")?.putImageData(new ImageData(pixels, width, height), 0, 0);
  return URL.createObjectURL(await canvas.convertToBlob());
}
