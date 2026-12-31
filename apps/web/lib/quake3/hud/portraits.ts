// The players' faces: the game's own pictures of them, read from the packs the engine has. Pure but for the reads.
import { listPack, type PackEntry, type PackFile, type Picture, readTga, unpack } from "../../shared/packFiles";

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
  let lists: { pack: PackFile; files: Map<string, PackEntry> }[] | undefined;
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
