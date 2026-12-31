// Files out of the player's own packs of the game: the map's picture, the words of the voice menu, the texts of a map,
// which maps there are. They are read when they are needed and never kept.
import { listPack, type PackEntry, type PackFile, unpack } from "../../shared/packFiles";

/** The largest picture there is of a map: 1024 by 1024 pixels of 32 bits, and what stands around them. */
const LARGEST = 4.5 * 1024 * 1024;

/** A pack held as bytes. */
export const packOf = (bytes: Uint8Array<ArrayBuffer>): PackFile => ({
  size: bytes.length,
  read: (at, length) => bytes.subarray(at, at + length),
});

export interface PackReader {
  /** A file by its path in small letters, or null. A later pack's goes before an earlier one's, as in the game. */
  read(path: string): Promise<Uint8Array | null>;
  text(path: string): Promise<string | null>;
  /** The paths of all files, in small letters. */
  names(): readonly string[];
}

/** `packs`: in the order the engine loads them. Their lists are read with the first file that is asked for. */
export function openPacks(packs: readonly PackFile[]): PackReader {
  let lists: { pack: PackFile; files: ReadonlyMap<string, PackEntry> }[] | undefined;
  const listed = () => (lists ??= packs.map((pack) => ({ pack, files: listPack(pack) })).toReversed());
  const read = async (path: string): Promise<Uint8Array | null> => {
    for (const { pack, files } of listed()) {
      const entry = files.get(path.toLowerCase());
      const found = entry && (await unpack(pack, entry, LARGEST).catch(() => null));
      if (found) return found;
    }
    return null;
  };
  return {
    read,
    // The game's files are from before UTF-8.
    text: async (path) => {
      const bytes = await read(path);
      return bytes && new TextDecoder("windows-1252").decode(bytes);
    },
    names: () => [...new Set(listed().flatMap(({ files }) => [...files.keys()]))],
  };
}
