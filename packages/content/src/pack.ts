// Takes files out of a pack (.pk3, a zip file). What stays is copied byte for byte, so the same pack always gives the same
// result, which can then be pinned by its hash. Pure.

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
/** The end record without a comment, and a central entry without its name, extra field and comment. */
const END_SIZE = 22;
const CENTRAL_SIZE = 46;
/** A zip's comment may be this long, after its end record. */
const MAX_COMMENT = 0xffff;

const viewOf = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset, data.byteLength);

/** Where the end record of the zip `data` starts. */
function endOf(data: Uint8Array): number {
  const view = viewOf(data);
  for (let at = data.length - END_SIZE; at >= Math.max(0, data.length - END_SIZE - MAX_COMMENT); at--)
    if (view.getUint32(at, true) === END) return at;
  throw new Error("This isn't a zip file: it has no end record.");
}

type Entry = {
  name: string;
  /** Where its data starts. */ at: number;
  /** Its entry in the list at the end. */ listed: Uint8Array;
};

/** The files of the zip `data`, in the order of its list, and where that list starts. */
function entriesOf(data: Uint8Array): { entries: Entry[]; list: number } {
  const view = viewOf(data);
  const end = endOf(data);
  const list = view.getUint32(end + 16, true);
  const entries: Entry[] = [];
  let next = list;
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(next, true) !== CENTRAL) throw new Error("The zip file's list of files is broken.");
    const name = view.getUint16(next + 28, true);
    const size = CENTRAL_SIZE + name + view.getUint16(next + 30, true) + view.getUint16(next + 32, true);
    const at = view.getUint32(next + 42, true);
    if (view.getUint32(at, true) !== LOCAL) throw new Error("The zip file's list names a file that isn't there.");
    entries.push({
      name: new TextDecoder().decode(data.subarray(next + CENTRAL_SIZE, next + CENTRAL_SIZE + name)),
      at,
      listed: data.slice(next, next + size),
    });
    next += size;
  }
  return { entries, list };
}

/** The names of the files in a pack. */
export const packNames = (data: Uint8Array): string[] => entriesOf(data).entries.map(({ name }) => name);

/** The pack `data` without the files whose names match `drop`. */
export function withoutFiles(data: Uint8Array, drop: RegExp): Uint8Array {
  const { entries, list } = entriesOf(data);
  // A file's data, with its header, runs to where the next one starts.
  const starts = [...entries.map(({ at }) => at), list].sort((a, b) => a - b);
  const files: Uint8Array[] = [];
  const listed: Uint8Array[] = [];
  let at = 0;
  for (const entry of entries.filter(({ name }) => !drop.test(name))) {
    const file = data.subarray(
      entry.at,
      starts.find((start) => start > entry.at),
    );
    viewOf(entry.listed).setUint32(42, at, true);
    files.push(file);
    listed.push(entry.listed);
    at += file.length;
  }
  const end = new Uint8Array(END_SIZE);
  const view = viewOf(end);
  view.setUint32(0, END, true);
  view.setUint16(8, listed.length, true);
  view.setUint16(10, listed.length, true);
  view.setUint32(
    12,
    listed.reduce((sum, entry) => sum + entry.length, 0),
    true,
  );
  view.setUint32(16, at, true);
  return new Uint8Array(Buffer.concat([...files, ...listed, end]));
}
