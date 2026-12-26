// Quake III Arena's own packs as id Software released them, for telling a file someone brings from another: the full
// game's nine (the first is sold, the others are its free 1.32 patch) and the free demo's one. Frag16 hosts none of the
// full game's. Sizes and SHA-256 are those of Debian's game-data-packager. Nothing but values and words, so pages, the
// server and the play page all read it.

export type KnownPack = { name: string; size: number; sha256: string };

/** The pack with the full game's maps, which only a copy that was bought has. */
export const MAIN_PACK: KnownPack = {
  name: "pak0.pk3",
  size: 479_493_658,
  sha256: "7ce8b3910620cd50a09e4f1100f426e8c6180f68895d589f80e6bd95af54bcae",
};

/** The demo's only pack, which has the same name. */
export const DEMO_PACK: KnownPack = {
  name: "pak0.pk3",
  size: 46_853_694,
  sha256: "e77abad2466f45a0a7ea018445528f9b95a0fe7789fa1abc1a7718bbf0754b08",
};

const megabytes = (bytes: number): string => {
  const size = bytes / 1_000_000;
  return `${size >= 10 ? size.toFixed(0) : size.toFixed(1)} MB`;
};

/**
 * Why a file of `size` bytes can't be the full game's main pack, naming the usual mistakes, or null when its size is
 * right and its contents are worth reading. `wanted` is the size of the one it has to be.
 */
export function mainPackProblem(size: number, wanted: number = MAIN_PACK.size): string | null {
  if (size === wanted) return null;
  const right = `The full game's is about ${megabytes(wanted)}.`;
  if (size === DEMO_PACK.size) return `It is the demo's ${DEMO_PACK.name} (${megabytes(size)}). ${right}`;
  return size < wanted
    ? `It is ${megabytes(size)}. ${right} The copy may have been cut short, or this is another file.`
    : `It is ${megabytes(size)}, so it is another file. ${right}`;
}

/** Why a file of the right size isn't the pack after all. */
export const MAIN_PACK_CHANGED =
  "It has the right size, but not the right contents. It may be damaged: copy it from the game again.";
