// The players' faces: the game's own pictures of them, read from the packs the engine has. Pure but for the reads.
import { listPack, type PackEntry, type PackFile, type Picture, readTga, unpack } from "../../shared/packFiles";

/** Where the game keeps a head's picture ("sarge/krusade"), or null for a name that could be no folder of its. */
export function portraitPath(head: string): string | null {
  const found = /^([a-z0-9_-]+)(?:\/([a-z0-9_-]+))?$/.exec(head);
  return found && `models/players/${found[1]}/icon_${found[2] ?? "default"}.tga`;
}

export type Portraits = (head: string) => Promise<string | null>;

/** Who the game draws for a character it doesn't have (cg_local.h, DEFAULT_MODEL). */
const STAND_IN = "sarge";

/** Whose picture to show for a head, the best first: its own, its character's plain one, then the stand-in's. */
const facesFor = (head: string): string[] => {
  const [character, skin] = head.split("/");
  return [...new Set([head, character!, ...(skin ? [`${STAND_IN}/${skin}`] : []), STAND_IN])];
};

/**
 * The pictures of heads, as addresses `show` makes of them, each made once. The engine reads a later pack's files
 * before an earlier one's, so this does too. Some of OpenArena's bots wear a skin without a picture, or are a character
 * its packs lack: they get the face of whom the game draws.
 */
export function openPortraits(
  packs: readonly PackFile[],
  show: (picture: Picture) => Promise<string | null>,
): Portraits {
  let lists: { pack: PackFile; files: Map<string, PackEntry> }[] | undefined;
  const made = new Map<string, Promise<string | null>>();
  const read = async (path: string) => {
    lists ??= packs.map((pack) => ({ pack, files: listPack(pack) })).toReversed();
    for (const { pack, files } of lists) {
      const entry = files.get(path);
      const bytes = entry && (await unpack(pack, entry));
      const picture = bytes && readTga(bytes);
      if (picture) return show(picture);
    }
    return null;
  };
  const own = (head: string): Promise<string | null> => {
    const known = made.get(head);
    if (known) return known;
    const path = portraitPath(head);
    const next = path ? read(path).catch(() => null) : Promise.resolve(null);
    made.set(head, next);
    return next;
  };
  return async (head) => {
    if (!portraitPath(head)) return null;
    for (const face of facesFor(head)) {
      const url = await own(face);
      if (url) return url;
    }
    return null;
  };
}
